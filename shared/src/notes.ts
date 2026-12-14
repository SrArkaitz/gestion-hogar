/** Notas de la casa (pestaña de Tareas): apuntes sueltos como el wifi, tallas o teléfonos. */

export const NOTE_TITLE_MAX = 120;
export const NOTE_TEXT_MAX = 10000;

export interface Note {
  id: string;
  title: string;
  text: string;
  /** Fijada: sale arriba. */
  pinned: boolean;
  /** Personal: solo la ve quien la creó. */
  personal: boolean;
  createdById: string;
  /** Quién la cambió por última vez. */
  updatedById: string;
  createdAt: string;
  updatedAt: string;
}

export interface NoteInput {
  title: string;
  text?: string;
  pinned?: boolean;
  personal?: boolean;
}
