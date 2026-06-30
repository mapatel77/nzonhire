import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { format, parseISO } from 'date-fns';

export interface BookingPricing {
  subtotal_cents: number;
  cleaning_fee_cents: number;
  delivery_fee_cents: number;
  total_cents: number;
  price_per_day_cents?: number;
  price_per_week_cents?: number;
  price_per_month_cents?: number;
}

interface BookingInProgress {
  listingId: string;
  listingTitle: string;
  startsAt: string; // ISO date string
  endsAt: string; // ISO date string
  pricing: BookingPricing;
  message: string;
}

interface BookingState {
  bookingInProgress: BookingInProgress | null;
}

interface BookingActions {
  setBookingData: (data: {
    listingId: string;
    listingTitle: string;
    startsAt: string;
    endsAt: string;
    pricing: BookingPricing;
  }) => void;
  setMessage: (message: string) => void;
  clearBooking: () => void;
  getBookingSummary: () => {
    listingId: string;
    listingTitle: string;
    startDate: Date;
    endDate: Date;
    formattedStartDate: string;
    formattedEndDate: string;
    durationDays: number;
    totalAmount: number;
    formattedTotal: string;
  } | null;
}

type BookingStore = BookingState & BookingActions;

const formatDateShort = (date: Date) => format(date, 'd MMM yyyy');
const formatDateFull = (date: Date) => format(date, 'EEEE, d MMMM yyyy');

export const useBookingStore = create<BookingStore>()(
  persist(
    (set, get) => ({
      bookingInProgress: null,

      setBookingData: ({ listingId, listingTitle, startsAt, endsAt, pricing }) => {
        set({
          bookingInProgress: {
            listingId,
            listingTitle,
            startsAt,
            endsAt,
            pricing,
            message: '',
          },
        });
      },

      setMessage: (message) => {
        const current = get().bookingInProgress;
        if (current) {
          set({
            bookingInProgress: {
              ...current,
              message,
            },
          });
        }
      },

      clearBooking: () => set({ bookingInProgress: null }),

      getBookingSummary: () => {
        const booking = get().bookingInProgress;
        if (!booking) return null;

        const startDate = parseISO(booking.startsAt);
        const endDate = parseISO(booking.endsAt);
        const durationMs = endDate.getTime() - startDate.getTime();
        const durationDays = Math.ceil(durationMs / (1000 * 60 * 60 * 24));

        const totalAmount = booking.pricing.total_cents;

        const totalDollars = totalAmount / 100;
        const formattedTotal = `$${totalDollars.toFixed(2)} NZD`;

        return {
          listingId: booking.listingId,
          listingTitle: booking.listingTitle,
          startDate,
          endDate,
          formattedStartDate: formatDateShort(startDate),
          formattedEndDate: formatDateShort(endDate),
          durationDays,
          totalAmount,
          formattedTotal,
        };
      },
    }),
    {
      name: 'nzonhire-booking',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        bookingInProgress: state.bookingInProgress,
      }),
    }
  )
);