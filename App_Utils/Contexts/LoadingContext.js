// LoadingContext.js
import React, { createContext, useState, useContext, useEffect, useCallback, useRef } from "react";

const LoadingContext = createContext();

export const LoadingProvider = ({ children }) => {
  const [loading, setLoad] = useState(false);
  const [loadingText, setLoadingText] = useState("");
  const timeoutRef = useRef(null);

  const setLoading = useCallback((isLoading, text = "Loading...") => {
    setLoad(isLoading);
    setLoadingText(text);

    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }

    if (isLoading) {
      // Set a timeout to automatically hide loading after 20 seconds
      timeoutRef.current = setTimeout(() => {
        setLoad(false);
        setLoadingText("");
        timeoutRef.current = null;
      }, 20000);
    }
  }, []);

  // Clean up timeout on unmount
  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  return (
    <LoadingContext.Provider value={{ loading, loadingText, setLoading }}>
      {children}
    </LoadingContext.Provider>
  );
};

export const useLoading = () => useContext(LoadingContext);
