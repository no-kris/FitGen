import { createContext, useContext } from "react";

export const DataContext = createContext(null);

export function useDataContext() {
  const context = useContext(DataContext);
  if (!context) {
    throw new Error(
      "useDataContext must be used within a DataContext.Provider"
    );
  }
  return context;
}
