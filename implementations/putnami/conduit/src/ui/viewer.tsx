import { createContext, useContext } from 'react';
import type { Viewer } from '../lib/types';

/** The signed-in user, read by the root layout's loader from the session cookie. */
export const ViewerContext = createContext<Viewer | null>(null);

export const useViewer = () => useContext(ViewerContext);
