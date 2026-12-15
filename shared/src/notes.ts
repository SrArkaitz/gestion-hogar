/** Notas rápidas de la casa (pestaña de Tareas): solo texto, para apuntar algo al momento. */

export const NOTE_TEXT_MAX = 10000;

export interface Note {
  id: string;
  text: string;
  createdById: string;
  /** Quién la cambió por última vez. */
  updatedById: string;
  createdAt: string;
  updatedAt: string;
}

export interface NoteInput {
  text: string;
}
