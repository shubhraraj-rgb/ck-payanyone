export const CRYPTO_PRICES: Record<string, number> = {
  BTC:  65000,
  ETH:   3200,
  SOL:    150,
  DOGE:  0.15,
}

export const CRYPTO_ASSETS = Object.keys(CRYPTO_PRICES)

export function getPrice(asset: string): number {
  const price = CRYPTO_PRICES[asset.toUpperCase()]
  if (!price) throw new Error(`Unknown asset: ${asset}`)
  return price
}
