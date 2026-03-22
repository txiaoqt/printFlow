import { PaperSize, ColorMode, FinishingOption, PrintSide } from './types';

export const PRICING = {
  [PaperSize.A4]: 2,
  [PaperSize.SHORT]: 2,
  [PaperSize.LONG]: 3,
  [PaperSize.LETTER]: 2,
  [PaperSize.LEGAL]: 3,
  [PaperSize.A3]: 10,
  
  COLOR_SURCHARGE: 5, // per page
  DOUBLE_SIDED_MULTIPLIER: 0.9, // 10% discount on double sided? Or just 2x? Let's say 1.8x
  
  FINISHING: {
    [FinishingOption.STAPLE]: 2,
    [FinishingOption.BIND]: 20,
    [FinishingOption.LAMINATE]: 15,
    [FinishingOption.NONE]: 0,
  }
};

export const calculateEstimate = (
  pages: number,
  copies: number,
  paperSize: PaperSize,
  colorMode: ColorMode,
  printSide: PrintSide,
  finishing: FinishingOption
): number => {
  let basePrice = PRICING[paperSize];
  if (colorMode === ColorMode.COLORED) {
    basePrice += PRICING.COLOR_SURCHARGE;
  }
  
  let totalPages = pages;
  if (printSide === PrintSide.DOUBLE) {
    // If double sided, maybe it's slightly cheaper per page?
    // Let's keep it simple: price per page * pages
  }
  
  const subtotal = basePrice * totalPages * copies;
  const finishingFee = PRICING.FINISHING[finishing] * copies;
  
  return subtotal + finishingFee;
};
