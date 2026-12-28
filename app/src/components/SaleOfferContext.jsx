'use client';
import { createContext, useContext } from 'react';

// Lets a server layout hand the signed-out Lifetime offer (lib/saleOffer) to
// the public header of a client page, which can't fetch it on the server
// itself. HeaderNav draws the sale strip from it (components/SaleStrip).
const SaleOfferContext = createContext(undefined);

export function SaleOfferProvider({ value, children }) {
    return <SaleOfferContext.Provider value={value}>{children}</SaleOfferContext.Provider>;
}

// undefined when no layout provided one.
export const useSaleOffer = () => useContext(SaleOfferContext);
