import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export type SortOption =
  | 'relevance'
  | 'price_asc'
  | 'price_desc'
  | 'rating'
  | 'newest';

export type ViewMode = 'grid' | 'map';

export type HireType = 'daily' | 'weekly' | 'monthly' | null;

interface SearchState {
  query: string;
  categorySlug: string | null;
  location: string | null;
  lat: number | null;
  lng: number | null;
  radiusKm: number;
  dateFrom: string | null;
  dateTo: string | null;
  priceMin: number | null;
  priceMax: number | null;
  hireType: HireType;
  sortBy: SortOption;
  viewMode: ViewMode;
  currentPage: number;
}

interface SearchActions {
  setQuery: (query: string) => void;
  setCategory: (categorySlug: string | null) => void;
  setLocation: (location: string | null, lat?: number | null, lng?: number | null) => void;
  setRadius: (radiusKm: number) => void;
  setDateRange: (from: string | null, to: string | null) => void;
  setPriceRange: (min: number | null, max: number | null) => void;
  setHireType: (type: HireType) => void;
  setSort: (sort: SortOption) => void;
  setViewMode: (mode: ViewMode) => void;
  setPage: (page: number) => void;
  resetFilters: () => void;
  getSearchParams: () => Record<string, string | number | null>;
}

type SearchStore = SearchState & SearchActions;

const initialState: SearchState = {
  query: '',
  categorySlug: null,
  location: null,
  lat: null,
  lng: null,
  radiusKm: 25,
  dateFrom: null,
  dateTo: null,
  priceMin: null,
  priceMax: null,
  hireType: null,
  sortBy: 'relevance',
  viewMode: 'grid',
  currentPage: 1,
};

export const useSearchStore = create<SearchStore>()(
  persist(
    (set, get) => ({
      ...initialState,

      setQuery: (query) => set({ query, currentPage: 1 }),

      setCategory: (categorySlug) => set({ categorySlug, currentPage: 1 }),

      setLocation: (location, lat = null, lng = null) =>
        set({ location, lat, lng, currentPage: 1 }),

      setRadius: (radiusKm) => set({ radiusKm, currentPage: 1 }),

      setDateRange: (dateFrom, dateTo) =>
        set({ dateFrom, dateTo, currentPage: 1 }),

      setPriceRange: (priceMin, priceMax) =>
        set({ priceMin, priceMax, currentPage: 1 }),

      setHireType: (hireType) => set({ hireType, currentPage: 1 }),

      setSort: (sortBy) => set({ sortBy, currentPage: 1 }),

      setViewMode: (viewMode) => set({ viewMode }),

      setPage: (currentPage) => set({ currentPage }),

      resetFilters: () =>
        set({
          query: '',
          categorySlug: null,
          location: null,
          lat: null,
          lng: null,
          radiusKm: 25,
          dateFrom: null,
          dateTo: null,
          priceMin: null,
          priceMax: null,
          hireType: null,
          sortBy: 'relevance',
          currentPage: 1,
        }),

      getSearchParams: () => {
        const state = get();
        const params: Record<string, string | number | null> = {};

        if (state.query) params.q = state.query;
        if (state.categorySlug) params.category = state.categorySlug;
        if (state.location) params.location = state.location;
        if (state.lat !== null) params.lat = state.lat;
        if (state.lng !== null) params.lng = state.lng;
        if (state.radiusKm !== 25) params.radius = state.radiusKm;
        if (state.dateFrom) params.from = state.dateFrom;
        if (state.dateTo) params.to = state.dateTo;
        if (state.priceMin !== null) params.price_min = state.priceMin;
        if (state.priceMax !== null) params.price_max = state.priceMax;
        if (state.hireType) params.hire_type = state.hireType;
        if (state.sortBy !== 'relevance') params.sort = state.sortBy;
        if (state.currentPage > 1) params.page = state.currentPage;

        return params;
      },
    }),
    {
      name: 'nzonhire-search',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        categorySlug: state.categorySlug,
        radiusKm: state.radiusKm,
        priceMin: state.priceMin,
        priceMax: state.priceMax,
        hireType: state.hireType,
        sortBy: state.sortBy,
        viewMode: state.viewMode,
      }),
    }
  )
);