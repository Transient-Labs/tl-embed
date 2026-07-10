import { createContext, useContext } from "react";

export const RpcViewportContext = createContext(true);

export const useIsNearViewport = () => useContext(RpcViewportContext);
