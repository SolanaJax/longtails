// What a sale fetches. The app itself only caps a bag's value at the money in its pools
// (capToLiquidity): it never works out the slip. So the school uses the usual pool: half its
// money in the coin and half in what it trades against, priced so the two sides multiplied
// stay the same. Real pools differ (fees, price ranges, more than one pool), so lessons say
// "about".

/**
 * The share of its listed value a sale fetches, when the sale is `share` of the money in the
 * pools (0.12 for 12%). 1 / (1 + 2 x share): a sale of 12% fetches about 81%.
 * @param {number} share
 */
export const fetchShareOf = (share) => 1 / (1 + 2 * share)

/**
 * About what a sale of `listed` dollars (at the listed price) fetches from pools holding
 * `liquidity` dollars. Always under the app's own cap on a bag's value: under half the pools.
 */
export const saleFetches = ({ listed, liquidity }) => listed * fetchShareOf(listed / liquidity)
