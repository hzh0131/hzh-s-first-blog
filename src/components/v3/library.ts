import { createContext, useContext } from "react";
import type { Note } from "@/lib/notes";
export const Library = createContext<Note[]>([]);
export const useNotes = () => useContext(Library);
