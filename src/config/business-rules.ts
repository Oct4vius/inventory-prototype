/**
 * Business rules: the single source of truth for every threshold and assumption.
 * Domain functions receive these as an argument (never import them implicitly),
 * so tests can pass different values and the "How this is calculated" panel
 * can display exactly what the code uses.
 */
export const BUSINESS_RULES = {
  /**
   * The window lengths (28, 90, 365-day lag) are also the windows of the v_product_demand view:
   * SQL sums the units, TypeScript divides. Change both together (a new migration).
   */
  demand: {
    /** Recent window, in days, used for the average daily demand. */
    shortWindowDays: 28,
    /** Longer, steadier window, in days. */
    longWindowDays: 90,
    /** Weight of the short window in the blended average (the long window gets 1 - this). */
    shortWindowWeight: 0.6,
    /**
     * The trend compares the long window with the same window this many days earlier.
     * One year, so the season cancels out: a December peak is not mistaken for growth.
     */
    trendLagDays: 365,
    /** Trend factor = last 90 days / same 90 days a year earlier, clamped to this range. */
    trendClamp: { min: 0.7, max: 1.3 },
  },
  /** Target probability of not running out during a replenishment cycle. */
  serviceLevel: 0.95,
  /** Days between ordering decisions; an order must cover lead time + this. */
  reviewPeriodDays: 14,
  excess: {
    /** Stock covering more days than this is excess. */
    coverDaysThreshold: 120,
  },
  newProduct: {
    /** Products with less sales history than this are flagged as new (low-confidence forecast). */
    minHistoryDays: 28,
  },
  supplierHistory: {
    /** Below this many received POs, the supplier's history is too thin: use the defaults. */
    minReceivedPOs: 5,
    defaultOnTimeRate: 0.85,
    defaultDelaySdDays: 3,
  },
  abc: {
    /** Products making up the first 80% of revenue are A, up to 95% are B, the rest C. */
    aCumulativeShare: 0.8,
    bCumulativeShare: 0.95,
  },
};

/** Inferred, not hand-written: numbers stay `number` so tests can override any rule. */
export type BusinessRules = typeof BUSINESS_RULES;
