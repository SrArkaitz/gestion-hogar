import { Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Note, NOTE_TEXT_MAX, productKey } from '@hogar/shared';
import { errorMessage } from '../core/errors';
import { SessionService } from '../core/session.service';
import { TasksTabs } from '../tasks/tasks-tabs';
import { NotesStore } from './notes.store';

/** Notas rápidas de la casa: se escribe y se añade, sin título ni más campos. */
@Component({
  selector: 'app-notes-page',
  imports: [FormsModule, TasksTabs],
  host: { class: 'view' },
  templateUrl: './notes.page.html',
})
export class NotesPage {
  protected readonly store = inject(NotesStore);
  private readonly session = inject(SessionService);

  protected readonly textMax = NOTE_TEXT_MAX;
  protected readonly draft = signal('');
  protected readonly query = signal('');
  /** La nota que se está editando en su sitio. */
  protected readonly editingId = signal<string | null>(null);
  protected readonly editText = signal('');
  protected readonly busy = signal(false);
  protected readonly formError = signal('');

  private readonly memberNames = computed(() => new Map(this.store.members().map((m) => [m.id, m.name])));

  /** Las que coinciden con la búsqueda (sin importar tildes ni mayúsculas). */
  protected readonly visible = computed(() => {
    const q = productKey(this.query());
    const notes = this.store.notes();
    return q ? notes.filter((n) => productKey(n.text).includes(q)) : notes;
  });

  constructor() {
    effect(() => {
      const id = this.session.household()?.id;
      if (id) void this.store.load(id);
    });
  }

  /** "Ana · 3 dic" (quién la cambió por última vez y cuándo). */
  protected byline(n: Note): string {
    const name = this.memberNames().get(n.updatedById) ?? 'Alguien que ya no está';
    const date = new Date(n.updatedAt).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
    return `${name} · ${date}`;
  }

  /** Intro añade; Mayús+Intro hace un salto de línea. */
  protected enterToAdd(e: Event) {
    const k = e as KeyboardEvent;
    if (k.shiftKey || k.isComposing) return;
    e.preventDefault();
    void this.add();
  }

  protected async add() {
    const text = this.draft().trim();
    if (!text || this.busy()) return;
    this.busy.set(true);
    this.formError.set('');
    try {
      await this.store.create({ text });
      this.draft.set('');
    } catch (err) {
      this.formError.set(errorMessage(err, 'No se pudo añadir. Revisa la conexión y vuelve a intentarlo.'));
    } finally {
      this.busy.set(false);
    }
  }

  protected edit(n: Note) {
    this.editText.set(n.text);
    this.editingId.set(n.id);
  }

  protected async saveEdit(n: Note) {
    const text = this.editText().trim();
    if (!text || this.busy()) return;
    this.busy.set(true);
    this.store.error.set(null);
    try {
      if (text !== n.text) await this.store.update(n.id, { text });
      this.editingId.set(null);
    } catch (err) {
      this.store.error.set(errorMessage(err, 'No se pudo guardar la nota.'));
    } finally {
      this.busy.set(false);
    }
  }

  protected async remove(n: Note) {
    const preview = n.text.length > 40 ? n.text.slice(0, 40) + '…' : n.text;
    if (!confirm(`¿Borrar la nota «${preview}»?`)) return;
    this.store.error.set(null);
    try {
      await this.store.remove(n.id);
    } catch (err) {
      this.store.error.set(errorMessage(err, 'No se pudo borrar la nota.'));
    }
  }
}
