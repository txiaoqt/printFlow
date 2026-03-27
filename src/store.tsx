import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Session } from '@supabase/supabase-js';
import {
  APP_NAME,
  EMPTY_CATALOG,
  ORDER_STATUS_CODE_TO_LABEL,
  ORDER_STATUS_LABEL_TO_CODE,
  PAYMENT_STATUS_CODE_TO_LABEL,
  PAYMENT_STATUS_LABEL_TO_CODE,
  SUBMISSION_TYPE_CODE_TO_LABEL,
  SUBMISSION_TYPE_LABEL_TO_CODE,
  USER_TYPE_CODE_TO_LABEL,
  USER_TYPE_LABEL_TO_CODE,
} from './constants';
import {
  getGuestDeviceId,
  getStoredGuestReferences,
  removeGuestReference as removeGuestReferenceFromStorage,
  saveGuestReference,
} from './lib/storage';
import {
  createPaymentProofAsset,
  parseStoredSubmissionFiles,
  summarizeStoredFiles,
  uploadOrderAssets,
} from './lib/orderAssets';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import {
  AppMode,
  AuthResult,
  CatalogData,
  CatalogOption,
  CreateOrderInput,
  GuestReferenceEntry,
  LoginInput,
  Order,
  OrderStatus,
  PaymentMethodOption,
  PaymentStatus,
  RegisterInput,
  SubmissionType,
  User,
  UserRole,
  UserType,
} from './types';

interface AppContextType {
  addOrder: (order: CreateOrderInput) => Promise<Order>;
  appMode: AppMode;
  authLoading: boolean;
  catalog: CatalogData;
  guestReferences: GuestReferenceEntry[];
  isAdmin: boolean;
  loading: boolean;
  orders: Order[];
  refreshOrders: () => Promise<void>;
  register: (input: RegisterInput) => Promise<AuthResult>;
  removeGuestReference: (referenceNumber: string) => void;
  signIn: (input: LoginInput) => Promise<AuthResult>;
  signOut: () => Promise<void>;
  trackOrder: (referenceNumber: string) => Promise<Order | null>;
  updateOrder: (id: string, updates: Partial<Order>) => Promise<Order | null>;
  user: User | null;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [catalog, setCatalog] = useState<CatalogData>(EMPTY_CATALOG);
  const [guestReferences, setGuestReferences] = useState<GuestReferenceEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [authLoading, setAuthLoading] = useState(true);
  const appMode: AppMode = isSupabaseConfigured ? 'supabase' : 'unconfigured';

  useEffect(() => {
    let isMounted = true;

    const initialize = async () => {
      setGuestReferences(getStoredGuestReferences());

      if (!supabase || !isSupabaseConfigured) {
        if (!isMounted) {
          return;
        }

        setCatalog(EMPTY_CATALOG);
        setUser(null);
        setOrders([]);
        setLoading(false);
        setAuthLoading(false);
        return;
      }

      const loadedCatalog = await loadCatalog();
      if (isMounted) {
        setCatalog(loadedCatalog);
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

  const isAdmin = user?.role === 'admin';

  async function loadCatalog() {
    if (!supabase || !isSupabaseConfigured) {
      return EMPTY_CATALOG;
    }

    const [{ data: optionRows, error: optionError }, { data: paymentRows, error: paymentError }] =
      await Promise.all([
        supabase
          .from('print_option_values')
          .select('*')
          .eq('is_active', true)
          .order('sort_order', { ascending: true }),
        supabase
          .from('payment_methods')
          .select('*')
          .eq('is_active', true)
          .order('sort_order', { ascending: true }),
      ]);

    if (optionError || paymentError || !optionRows || !paymentRows) {
      return EMPTY_CATALOG;
    }

    const grouped: CatalogData = {
      colorModes: [],
      finishingOptions: [],
      orientations: [],
      paperSizes: [],
      paymentMethods: paymentRows.map(mapPaymentMethodRow),
      printSides: [],
    };

    for (const row of optionRows) {
      const option = mapCatalogOptionRow(row);
      if (!option) {
        continue;
      }

      if (option.groupCode === 'paper_size') {
        grouped.paperSizes.push(option);
      }
      if (option.groupCode === 'color_mode') {
        grouped.colorModes.push(option);
      }
      if (option.groupCode === 'print_side') {
        grouped.printSides.push(option);
      }
      if (option.groupCode === 'orientation') {
        grouped.orientations.push(option);
      }
      if (option.groupCode === 'finishing') {
        grouped.finishingOptions.push(option);
      }
    }

    return grouped;
  }

  async function syncSession(session: Session | null) {
    if (!supabase || !isSupabaseConfigured) {
      setLoading(false);
      setAuthLoading(false);
      return;
    }

    setAuthLoading(true);

    if (!session?.user) {
      setUser(null);
      setOrders([]);
      setLoading(false);
      setAuthLoading(false);
      return;
    }

    const resolvedUser = await fetchUserForSession(session);
    if (!resolvedUser) {
      setUser(null);
      setOrders([]);
      setLoading(false);
      setAuthLoading(false);
      return;
    }

    setUser(resolvedUser);
    await refreshOrdersForUser(resolvedUser);
    setLoading(false);
    setAuthLoading(false);
  }

  async function fetchUserForSession(session: Session): Promise<User | null> {
    if (!supabase) {
      return null;
    }

    const email = session.user.email ?? '';
    const metadataName =
      typeof session.user.user_metadata.full_name === 'string'
        ? session.user.user_metadata.full_name
        : email.split('@')[0] || APP_NAME;
    const metadataContact =
      typeof session.user.user_metadata.contact_number === 'string'
        ? session.user.user_metadata.contact_number
        : '';

    let profile = await fetchProfileByAuthUserId(session.user.id);
    if (!profile) {
      profile = await ensureProfileForCurrentSession(session.user.id, {
        contact: metadataContact,
        email,
        name: metadataName,
        role: 'customer',
      });
    }

    const { data: adminRow } = await supabase
      .from('admin_accounts')
      .select('*')
      .eq('auth_user_id', session.user.id)
      .eq('is_active', true)
      .maybeSingle();

    if (adminRow) {
      return {
        adminAccountId: adminRow.id,
        authUserId: session.user.id,
        contact: profile?.contact ?? '',
        email: adminRow.email ?? email,
        id: adminRow.id,
        isActive: Boolean(adminRow.is_active),
        name: adminRow.display_name ?? profile?.name ?? metadataName,
        profileId: profile?.profileId,
        role: 'admin',
        sessionKind: 'admin',
        username: adminRow.username ?? undefined,
      };
    }

    if (!profile) {
      return null;
    }

    if (!profile.isActive) {
      return null;
    }

    return profile;
  }

  async function fetchProfileByAuthUserId(authUserId: string) {
    if (!supabase) {
      return null;
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('auth_user_id', authUserId)
      .maybeSingle();

    if (error || !data) {
      return null;
    }

    return mapProfileRow(data);
  }

  async function ensureProfile(
    authUserId: string,
    profile: Pick<User, 'contact' | 'email' | 'name' | 'role'>,
  ) {
    if (!supabase) {
      return null;
    }

    const { data, error } = await supabase
      .from('profiles')
      .upsert(
        {
          auth_user_id: authUserId,
          contact_number: profile.contact || null,
          email: profile.email,
          full_name: profile.name,
          role: profile.role,
        },
        { onConflict: 'auth_user_id' },
      )
      .select('*')
      .single();

    if (error || !data) {
      return null;
    }

    return mapProfileRow(data);
  }

  async function ensureProfileForCurrentSession(
    authUserId: string,
    profile: Pick<User, 'contact' | 'email' | 'name' | 'role'>,
  ) {
    if (!supabase) {
      return null;
    }

    const rpc = await supabase.rpc('ensure_current_user_profile', {
      p_contact_number: profile.contact || null,
      p_email: profile.email || null,
      p_full_name: profile.name || null,
    });

    if (!rpc.error) {
      const syncedProfile = await fetchProfileByAuthUserId(authUserId);
      if (syncedProfile) {
        return syncedProfile;
      }
    }

    return ensureProfile(authUserId, profile);
  }

  async function refreshOrdersForUser(targetUser: User | null) {
    if (!supabase || !isSupabaseConfigured || !targetUser) {
      setOrders([]);
      return;
    }

    let query = supabase.from('print_orders').select('*').order('created_at', { ascending: false });

    if (targetUser.role !== 'admin') {
      if (!targetUser.profileId) {
        setOrders([]);
        return;
      }

      query = query.eq('profile_id', targetUser.profileId);
    }

    const { data, error } = await query;
    if (error || !data) {
      setOrders([]);
      return;
    }

    setOrders(data.map(mapOrderRow));
  }

  async function signIn(input: LoginInput): Promise<AuthResult> {
    if (!supabase || !isSupabaseConfigured) {
      return {
        error: 'Supabase is not configured yet. Add your environment keys first.',
        ok: false,
      };
    }

    if (input.mode === 'admin') {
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

    const { data, error } = await supabase.auth.signInWithPassword({
      email: input.identifier.trim(),
      password: input.password,
    });

    if (error) {
      return { error: error.message, ok: false };
    }

    if (data.user) {
      const profile = await fetchProfileByAuthUserId(data.user.id);
      if (profile && !profile.isActive) {
        await supabase.auth.signOut();
        return {
          error: `This customer account is currently inactive. Please contact ${APP_NAME} support.`,
          ok: false,
        };
      }
    }

    return { ok: true, role: 'customer' };
  }

  async function register(input: RegisterInput): Promise<AuthResult> {
    if (!supabase || !isSupabaseConfigured) {
      return {
        error: 'Supabase is not configured yet. Add your environment keys first.',
        ok: false,
      };
    }

    const { data, error } = await supabase.auth.signUp({
      email: input.email,
      options: {
        data: {
          contact_number: input.contact,
          full_name: input.name,
        },
      },
      password: input.password,
    });

    if (error) {
      return { error: error.message, ok: false };
    }

    if (data.user && data.session) {
      const profile = await ensureProfileForCurrentSession(data.user.id, {
        contact: input.contact,
        email: input.email,
        name: input.name,
        role: 'customer',
      });

      if (!profile) {
        await supabase.auth.signOut();
        return {
          error:
            'Account was created, but the customer profile could not be saved yet. Run the latest Supabase schema, then sign in again.',
          ok: false,
        };
      }
    }

    return {
      needsEmailConfirmation: !data.session,
      ok: true,
      role: 'customer',
    };
  }

  async function signOut() {
    if (!supabase || !isSupabaseConfigured) {
      setUser(null);
      setOrders([]);
      return;
    }

    if (user?.role === 'admin') {
      await supabase.rpc('record_admin_logout');
    }

    await supabase.auth.signOut();
    setUser(null);
    setOrders([]);
  }

  async function addOrder(orderData: CreateOrderInput) {
    if (!supabase || !isSupabaseConfigured) {
      throw new Error('Supabase is not configured yet.');
    }

    if (user && !user.profileId) {
      throw new Error('Your profile is not ready yet. Please sign out and sign in again.');
    }

    const uploadScope = user?.authUserId ?? getGuestDeviceId();
    const uploadedSubmissionFiles =
      orderData.submissionFiles?.length
        ? orderData.submissionFiles
        : orderData.submissionUploadFiles?.length &&
            (orderData.submissionType === SubmissionType.FILE ||
              orderData.submissionType === SubmissionType.IMAGE)
        ? await uploadOrderAssets(supabase, orderData.submissionUploadFiles, {
            kind: 'submission',
            scope: uploadScope,
          })
        : [];
    const uploadedPaymentProof =
      orderData.paymentProofFile
        ? (
            await uploadOrderAssets(supabase, [orderData.paymentProofFile], {
              kind: 'payment_proof',
              scope: uploadScope,
            })
          )[0]
        : undefined;

    const initialOrderStatus =
      orderData.paymentStatus === PaymentStatus.PENDING_VERIFICATION
        ? OrderStatus.PENDING_VERIFICATION
        : orderData.paymentStatus === PaymentStatus.UNPAID
          ? OrderStatus.PENDING_PAYMENT
          : OrderStatus.SUBMITTED;

    const payload = {
      admin_notes: null,
      copies: orderData.settings.copies,
      customer_contact: orderData.customerContact,
      customer_email: orderData.customerEmail || null,
      customer_name: orderData.customerName,
      estimated_total: orderData.estimatedTotal,
      finishing_code: orderData.settings.finishingCode,
      finishing_label: orderData.settings.finishing,
      guest_device_id: orderData.userType === UserType.GUEST ? getGuestDeviceId() : null,
      notes: orderData.settings.notes || null,
      order_status_code: ORDER_STATUS_LABEL_TO_CODE[initialOrderStatus],
      orientation_code: orderData.settings.orientationCode,
      orientation_label: orderData.settings.orientation,
      page_count: orderData.pageCount,
      page_range: orderData.settings.pageRange,
      pages_per_sheet: orderData.settings.pagesPerSheet,
      paper_size_code: orderData.settings.paperSizeCode,
      paper_size_label: orderData.settings.paperSize,
      payment_method_code: orderData.paymentMethodCode,
      payment_method_label: orderData.paymentMethod,
      payment_proof_url: uploadedPaymentProof?.path || orderData.paymentProofUrl || null,
      payment_status_code: PAYMENT_STATUS_LABEL_TO_CODE[orderData.paymentStatus],
      pricing_breakdown: orderData.pricingBreakdown ?? null,
      print_side_code: orderData.settings.printSideCode,
      print_side_label: orderData.settings.printSide,
      profile_id: user?.profileId ?? null,
      submission_files:
        uploadedSubmissionFiles.length > 0
          ? uploadedSubmissionFiles
          : orderData.fileNames?.length
            ? orderData.fileNames
            : null,
      submission_label:
        orderData.fileName || orderData.submissionNote || orderData.submissionType || 'Print request',
      submission_link: orderData.fileLink || null,
      submission_note: orderData.submissionNote || null,
      submission_type_code: SUBMISSION_TYPE_LABEL_TO_CODE[orderData.submissionType],
      user_type_code: USER_TYPE_LABEL_TO_CODE[orderData.userType],
      color_mode_code: orderData.settings.colorModeCode,
      color_mode_label: orderData.settings.colorMode,
    };

    let { data, error } = await supabase.from('print_orders').insert(payload).select('*').single();

    if (error?.message?.includes('submission_files')) {
      if (uploadedSubmissionFiles.length > 0) {
        throw new Error(
          'Order file storage is not fully configured yet. Run the latest Supabase schema, then try again.',
        );
      }

      const { submission_files: _ignored, ...fallbackPayload } = payload;
      const fallbackResult = await supabase
        .from('print_orders')
        .insert(fallbackPayload)
        .select('*')
        .single();

      data = fallbackResult.data;
      error = fallbackResult.error;
    }

    if (error || !data) {
      throw new Error(error?.message ?? 'Unable to submit your order.');
    }

    const mappedOrder = mapOrderRow(data);
    setOrders((prev) => [mappedOrder, ...prev]);

    if (mappedOrder.userType === UserType.GUEST) {
      const nextReferences = saveGuestReference(buildGuestReferenceEntry(mappedOrder));
      setGuestReferences(nextReferences);
    }

    return mappedOrder;
  }

  async function updateOrder(id: string, updates: Partial<Order>) {
    if (!supabase || !isSupabaseConfigured) {
      return null;
    }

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

  async function refreshOrders() {
    await refreshOrdersForUser(user);
  }

  async function trackOrder(referenceNumber: string) {
    if (!supabase || !isSupabaseConfigured) {
      return null;
    }

    const normalizedReference = referenceNumber.trim().toUpperCase();
    if (!normalizedReference) {
      return null;
    }

    const rpcResponse = await supabase.rpc('track_print_order', {
      p_reference_number: normalizedReference,
    });

    if (!rpcResponse.error) {
      const rawRow = Array.isArray(rpcResponse.data) ? rpcResponse.data[0] : rpcResponse.data;
      return rawRow ? mapOrderRow(rawRow) : null;
    }

    const directQuery = await supabase
      .from('print_orders')
      .select('*')
      .eq('reference_number', normalizedReference)
      .maybeSingle();

    if (directQuery.error || !directQuery.data) {
      return null;
    }

    return mapOrderRow(directQuery.data);
  }

  function removeGuestReference(referenceNumber: string) {
    const nextReferences = removeGuestReferenceFromStorage(referenceNumber);
    setGuestReferences(nextReferences);
  }

  const contextValue = useMemo<AppContextType>(
    () => ({
      addOrder,
      appMode,
      authLoading,
      catalog,
      guestReferences,
      isAdmin,
      loading,
      orders,
      refreshOrders,
      register,
      removeGuestReference,
      signIn,
      signOut,
      trackOrder,
      updateOrder,
      user,
    }),
    [appMode, authLoading, catalog, guestReferences, isAdmin, loading, orders, user],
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

function buildGuestReferenceEntry(order: Order): GuestReferenceEntry {
  return {
    createdAt: order.submittedAt,
    customerName: order.customerName,
    estimatedTotal: order.estimatedTotal,
    orderStatus: order.orderStatus,
    queueNumber: order.queueNumber,
    referenceNumber: order.referenceNumber,
  };
}

function mapProfileRow(row: any): User {
  return {
    authUserId: row.auth_user_id ?? undefined,
    contact: row.contact_number ?? '',
    email: row.email ?? '',
    id: row.id,
    isActive: Boolean(row.is_active),
    name: row.full_name ?? row.email ?? `${APP_NAME} User`,
    profileId: row.id,
    role: (row.role === 'admin' ? 'admin' : 'customer') as UserRole,
    sessionKind: row.role === 'admin' ? 'admin' : 'customer',
  };
}

function mapCatalogOptionRow(row: any): CatalogOption | null {
  if (
    row.group_code !== 'paper_size' &&
    row.group_code !== 'color_mode' &&
    row.group_code !== 'print_side' &&
    row.group_code !== 'orientation' &&
    row.group_code !== 'finishing'
  ) {
    return null;
  }

  return {
    code: row.code,
    description: row.description ?? undefined,
    groupCode: row.group_code,
    id: row.id,
    isActive: Boolean(row.is_active),
    isDefault: Boolean(row.is_default),
    label: row.label,
    metadata: row.metadata ?? undefined,
    pricing: row.pricing ?? {},
    sortOrder: row.sort_order ?? 0,
  };
}

function mapPaymentMethodRow(row: any): PaymentMethodOption {
  return {
    accountName: row.account_name ?? undefined,
    accountNumber: row.account_number ?? undefined,
    code: row.code,
    details: row.details ?? undefined,
    id: row.id,
    instructions: row.instructions ?? undefined,
    isActive: Boolean(row.is_active),
    isDefault: Boolean(row.is_default),
    isOnline: Boolean(row.is_online),
    label: row.label,
    qrPayload: row.qr_payload ?? undefined,
    sortOrder: row.sort_order ?? 0,
  };
}

function mapOrderRow(row: any): Order {
  const submissionTypeCode = row.submission_type_code ?? 'file';
  const paymentStatusCode = row.payment_status_code ?? 'unpaid';
  const orderStatusCode = row.order_status_code ?? 'submitted';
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
    orderStatus: ORDER_STATUS_CODE_TO_LABEL[orderStatusCode] ?? OrderStatus.SUBMITTED,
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
