const FEE_BANDS = [
    { id: 'any', minPrice: undefined, maxPrice: undefined },
    { id: '250-350', minPrice: 250, maxPrice: 350 },
    { id: '350-500', minPrice: 350, maxPrice: 500 },
    { id: '500+', minPrice: 500, maxPrice: undefined },
] as const;

type FeeBandId = (typeof FEE_BANDS)[number]['id'];

function resolveFeeBandId(
    minPrice: number | undefined,
    maxPrice: number | undefined,
): FeeBandId {
    const match = FEE_BANDS.find(
        (band) => band.minPrice === minPrice && band.maxPrice === maxPrice,
    );
    return match?.id ?? 'any';
}

export { FEE_BANDS, resolveFeeBandId };
export type { FeeBandId };
