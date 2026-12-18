import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import Storage from "../../../App_Utils/Services/StorageService";
import { getKitchenForPartner } from "../Services/DearKitchenAPI";

const DearKitchenContext = createContext(null);

export const DearKitchenProvider = ({ children }) => {
  const [partner, setPartnerState] = useState(null);
  const [kitchen, setKitchenState] = useState(null);
  const [hydrating, setHydrating] = useState(true);
  const partnerRef = useRef(null);
  const sessionGenerationRef = useRef(0);

  useEffect(() => {
    const hydrateSession = async () => {
      const generation = sessionGenerationRef.current;
      try {
        const [storedPartner, storedKitchen] = await Promise.all([
          Storage.getData("DEARKITCHEN_PARTNER"),
          Storage.getData("DEARKITCHEN_KITCHEN"),
        ]);

        let nextPartner = storedPartner || null;
        if (!nextPartner) {
          const [role, data] = await Promise.all([
            Storage.getData("ROLE"),
            Storage.getData("DATA"),
          ]);
          if (String(role || "").toUpperCase() === "KITCHENPARTNER" && data?.transid) {
            nextPartner = data;
            await Storage.storeData("DEARKITCHEN_PARTNER", data);
          }
        }

        const partnerId = nextPartner?.transid;
        if (generation !== sessionGenerationRef.current) return;

        partnerRef.current = nextPartner || null;
        setPartnerState(nextPartner || null);

        // Keep a previously validated kitchen available while a refresh is
        // offline. The cache is only removed after a successful lookup proves
        // that the partner no longer has an active/approved kitchen.
        setKitchenState(storedKitchen || null);
        const freshKitchen = partnerId ? await getKitchenForPartner(partnerId) : null;
        if (!freshKitchen && partnerId) {
          await Promise.all([
            Storage.clearPartnerSession(),
            Storage.removeDataByPrefixes(["DEARKITCHEN_", "DK_"]),
          ]);
          partnerRef.current = null;
          setPartnerState(null);
          setKitchenState(null);
          return;
        }
        if (freshKitchen) {
          if (generation !== sessionGenerationRef.current) return;
          setKitchenState(freshKitchen);
          await Storage.storeData("DEARKITCHEN_KITCHEN", freshKitchen);
        }
      } catch (error) {
        console.error("Dear Kitchen session hydrate error:", error?.message || error);
      } finally {
        setHydrating(false);
      }
    };

    hydrateSession();
  }, []);

  const setSession = useCallback(async ({ partner: nextPartner, kitchen: nextKitchen }) => {
    sessionGenerationRef.current += 1;
    partnerRef.current = nextPartner || null;
    setPartnerState(nextPartner || null);
    setKitchenState(nextKitchen || null);
    await Storage.storeData("DEARKITCHEN_PARTNER", nextPartner || null);
    await Storage.storeData("DEARKITCHEN_KITCHEN", nextKitchen || null);
  }, []);

  const setKitchen = useCallback(async (nextKitchen) => {
    setKitchenState(nextKitchen || null);
    await Storage.storeData("DEARKITCHEN_KITCHEN", nextKitchen || null);
  }, []);

  const refreshKitchen = useCallback(async (partnerUserId = partner?.transid) => {
    if (!partnerUserId) return null;
    const generation = sessionGenerationRef.current;
    const freshKitchen = await getKitchenForPartner(partnerUserId);

    const activePartnerId = partnerRef.current?.transid;
    if (
      generation === sessionGenerationRef.current &&
      String(activePartnerId || "") === String(partnerUserId) &&
      freshKitchen
    ) {
      await setKitchen(freshKitchen);
      return freshKitchen;
    }

    return null;
  }, [partner?.transid, setKitchen]);

  const clearSession = useCallback(async () => {
    sessionGenerationRef.current += 1;
    partnerRef.current = null;
    setPartnerState(null);
    setKitchenState(null);

    await Storage.clearPartnerSession();
  }, []);

  return (
    <DearKitchenContext.Provider
      value={{
        partner,
        partnerId: partner?.transid,
        kitchen,
        kitchenId: kitchen?.kitchenid || kitchen?.transid,
        hydrating,
        isAuthenticated: !!partner && !!kitchen,
        setSession,
        setKitchen,
        refreshKitchen,
        clearSession,
      }}
    >
      {children}
    </DearKitchenContext.Provider>
  );
};

export const useDearKitchen = () => useContext(DearKitchenContext);
