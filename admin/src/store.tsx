import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Session } from '@supabase/supabase-js';
import {
  APP_NAME,
  ORDER_STATUS_CODE_TO_LABEL,
  ORDER_STATUS_LABEL_TO_CODE,
  PAYMENT_STATUS_CODE_TO_LABEL,
  PAYMENT_STATUS_LABEL_TO_CODE,
  SUBMISSION_TYPE_CODE_TO_LABEL,
  USER_TYPE_CODE_TO_LABEL,
} from '@shared/constants';
import {
  createPaymentProofAsset,
  parseStoredSubmissionFiles,
  summarizeStoredFiles,
} from '@shared/lib/orderAssets';
import { getInitialOrderStatusForPaymentStatus, getSyncedOrderStatusForPaymentStatus } from '@shared/lib/orderStatusRules';
import { isSupabaseConfigured, supabase } from '@shared/lib/supabase';
import {
  AppMode,
  AuthResult,
  Order,
  OrderStatus,
  PaymentStatus,
  SubmissionType,
  User,
  UserType,
} from '@shared/types';

type AdminLoginInput = {
  identifier: string;
  password: string;
};

interface AppContextType {
  appMode: AppMode;
  authLoading: boolean;
  orders: Order[];
  refreshOrders: () => Promise<void>;
  signIn: (input: AdminLoginInput) => Promise<AuthResult>;
  signOut: () => Promise<void>;
  updateOrder: (id: string, updates: Partial<Order>) => Promise<Order | null>;
  user: User | null;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [authLoading, setAuthLoading] = useState(true);
  const appMode: AppMode = isSupabaseConfigured ? 'supabase' : 'unconfigured';

  useEffect(() => {
    let isMounted = true;

    const initialize = async () => {
      if (!supabase || !isSupabaseConfigured) {
        if (!isMounted) {
          return;
        }

        setUser(null);
        setOrders([]);
        setAuthLoading(false);
        return;
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (isMounted) {
        await syncSession(session);
      }
    };

    void initialize();

    if (!supabase || !isSupabaseConfigured) {
      return () => {
        isMounted = false;
      };
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      void syncSession(session);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  async function syncSession(session: Session | null) {
    if (!supabase || !isSupabaseConfigured) {
      setUser(null);
      setOrders([]);
      setAuthLoading(false);
      return;
    }

    setAuthLoading(true);

    if (!session?.user) {
      setUser(null);
      setOrders([]);
      setAuthLoading(false);
      return;
    }

    const resolvedUser = await fetchAdminUserForSession(session);
    if (!resolvedUser) {
      await supabase.auth.signOut();
      setUser(null);
      setOrders([]);
      setAuthLoading(false);
      return;
    }

    setUser(resolvedUser);
    await refreshOrders();
    setAuthLoading(false);
  }

  async function fetchAdminUserForSession(session: Session): Promise<User | null> {
    if (!supabase) {
      return null;
    }

    const { data: adminRow, error } = await supabase
      .from('admin_accounts')
      .select('*')
      .eq('auth_user_id', session.user.id)
      .eq('is_active', true)
      .maybeSingle();

    if (error || !adminRow) {
      return null;
    }

    const email = adminRow.email ?? session.user.email ?? '';
    const fallbackName = email.split('@')[0] || APP_NAME;
    const metadataContact =
      typeof session.user.user_metadata.contact_number === 'string'
        ? session.user.user_metadata.contact_number
        : '';

    return {
      adminAccountId: adminRow.id,
      authUserId: session.user.id,
      contact: metadataContact,
      email,
      id: adminRow.id,
      isActive: Boolean(adminRow.is_active),
      name: adminRow.display_name ?? fallbackName,
      role: 'admin',
      sessionKind: 'admin',
      username: adminRow.username ?? undefined,
    };
  }

  async function refreshOrders() {
    if (!supabase || !isSupabaseConfigured) {
      setOrders([]);
      return;
    }

    const { data, error } = await supabase
      .from('print_orders')
      .select('*')
      .order('created_at', { ascending: false });

    if (error || !data) {
      setOrders([]);
      return;
    }

    setOrders(data.map(mapOrderRow));
  }

  async function signIn(input: AdminLoginInput): Promise<AuthResult> {
    if (!supabase || !isSupabaseConfigured) {
      return {
        error: 'Supabase is not configured yet. Add your environment keys first.',
        ok: false,
      };
    }

    const lookup = await supabase.rpc('resolve_admin_login', {
      p_username: input.identifier.trim(),
    });

    const resolved = Array.isArray(lookup.data) ? lookup.data[0] : lookup.data;
    if (lookup.error || !resolved?.email || !resolved?.is_active) {
      return {
        error: 'Admin account not found or inactive.',
        ok: false,
      };
    }

    const { error } = await supabase.auth.signInWithPassword({
      email: resolved.email,
      password: input.password,
    });

    if (error) {
      return { error: error.message, ok: false };
    }

    await supabase.rpc('record_admin_login');
    return { ok: true, role: 'admin' };
  }

  async function signOut() {
    if (!supabase || !isSupabaseConfigured) {
      setUser(null);
      setOrders([]);
      return;
    }

    await supabase.rpc('record_admin_logout');
    await supabase.auth.signOut();
    setUser(null);
    setOrders([]);
  }

  async function updateOrder(id: string, updates: Partial<Order>) {
    if (!supabase || !isSupabaseConfigured) {
      return null;
    }

    const currentOrder = orders.find((order) => order.id === id);

    const dbUpdates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (updates.adminNotes !== undefined) {
      dbUpdates.admin_notes = updates.adminNotes;
    }
    if (updates.orderStatus) {
      dbUpdates.order_status_code = ORDER_STATUS_LABEL_TO_CODE[updates.orderStatus];
    }
    if (updates.paymentStatus) {
      dbUpdates.payment_status_code = PAYMENT_STATUS_LABEL_TO_CODE[updates.paymentStatus];
      if (!updates.orderStatus) {
        dbUpdates.order_status_code = ORDER_STATUS_LABEL_TO_CODE[
          getSyncedOrderStatusForPaymentStatus(updates.paymentStatus, currentOrder?.orderStatus)
        ];
      }
    }

    const { data, error } = await supabase
      .from('print_orders')
      .update(dbUpdates)
      .eq('id', id)
      .select('*')
      .single();

    if (error || !data) {
      return null;
    }

    const mappedOrder = mapOrderRow(data);
    setOrders((prev) => prev.map((order) => (order.id === id ? mappedOrder : order)));
    return mappedOrder;
  }

  const contextValue = useMemo<AppContextType>(
    () => ({
      appMode,
      authLoading,
      orders,
      refreshOrders,
      signIn,
      signOut,
      updateOrder,
      user,
    }),
    [appMode, authLoading, orders, user],
  );

  return <AppContext.Provider value={contextValue}>{children}</AppContext.Provider>;
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within AppProvider');
  }

  return context;
};

function mapOrderRow(row: any): Order {
  const submissionTypeCode = row.submission_type_code ?? 'file';
  const paymentStatusCode = row.payment_status_code ?? 'unpaid';
  const fallbackOrderStatus = getInitialOrderStatusForPaymentStatus(
    PAYMENT_STATUS_CODE_TO_LABEL[paymentStatusCode] ?? PaymentStatus.UNPAID,
  );
  const orderStatusCode = row.order_status_code ?? ORDER_STATUS_LABEL_TO_CODE[fallbackOrderStatus];
  const userTypeCode = row.user_type_code ?? 'guest';
  const submissionFiles = parseStoredSubmissionFiles(row.submission_files, row.submission_label);
  const fileNames = submissionFiles.map((asset) => asset.name);

  return {
    adminNotes: row.admin_notes ?? undefined,
    branchId: row.branch_id ?? undefined,
    branchName: row.branch_name ?? undefined,
    customerContact: row.customer_contact ?? '',
    customerEmail: row.customer_email ?? undefined,
    customerName: row.customer_name ?? '',
    estimatedTotal: Number(row.estimated_total ?? 0),
    fileLink: row.submission_link ?? undefined,
    fileName: summarizeStoredFiles(submissionFiles, row.submission_label),
    fileNames,
    guestDeviceId: row.guest_device_id ?? null,
    id: row.id,
    orderStatus: ORDER_STATUS_CODE_TO_LABEL[orderStatusCode] ?? fallbackOrderStatus,
    pageCount: Number(row.page_count ?? 1),
    paymentMethod: row.payment_method_label ?? '',
    paymentMethodCode: row.payment_method_code ?? '',
    paymentProof: createPaymentProofAsset(row.payment_proof_url ?? undefined),
    paymentProofUrl: row.payment_proof_url ?? undefined,
    paymentStatus: PAYMENT_STATUS_CODE_TO_LABEL[paymentStatusCode] ?? PaymentStatus.UNPAID,
    pricingBreakdown: row.pricing_breakdown ?? undefined,
    profileId: row.profile_id ?? null,
    queueNumber: Number(row.queue_number ?? 0),
    referenceNumber: row.reference_number ?? '',
    settings: {
      colorMode: row.color_mode_label ?? '',
      colorModeCode: row.color_mode_code ?? '',
      copies: Number(row.copies ?? 1),
      finishing: row.finishing_label ?? '',
      finishingCode: row.finishing_code ?? '',
      notes: row.notes ?? '',
      orientation: row.orientation_label ?? '',
      orientationCode: row.orientation_code ?? '',
      pageRange: row.page_range ?? 'All',
      pagesPerSheet: Number(row.pages_per_sheet ?? 1),
      paperSize: row.paper_size_label ?? '',
      paperSizeCode: row.paper_size_code ?? '',
      printSide: row.print_side_label ?? '',
      printSideCode: row.print_side_code ?? '',
    },
    submissionFiles,
    submissionNote: row.submission_note ?? undefined,
    submissionType: SUBMISSION_TYPE_CODE_TO_LABEL[submissionTypeCode] ?? SubmissionType.FILE,
    submittedAt: row.created_at ?? new Date().toISOString(),
    updatedAt: row.updated_at ?? undefined,
    userType: USER_TYPE_CODE_TO_LABEL[userTypeCode] ?? UserType.GUEST,
  };
}
