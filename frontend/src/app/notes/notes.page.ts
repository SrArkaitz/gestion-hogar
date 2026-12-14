import { Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Note, NOTE_TEXT_MAX, NOTE_TITLE_MAX, productKey } from '@hogar/shared';
import { errorMessage } from '../core/errors';
import { SessionService } from '../core/session.service';
import { TasksTabs } from '../tasks/tasks-tabs';
import { NotesStore } from './notes.store';

/** Notas de la casa: apuntes sueltos (el wifi, teléfonos, tallas…). Las personales solo las ve quien las crea. */
@Component({
  selector: 'app-notes-page',
  imports: [FormsModule, TasksTabs],
  host: { class: 'view' },
  templateUrl: './notes.page.html',
})
export class NotesPage {
  protected readonly store = inject(NotesStore);
  private readonly session = inject(SessionService);

  protected readonly titleMax = NOTE_TITLE_MAX;
  protected readonly textMax = NOTE_TEXT_MAX;
  protected readonly me = computed(() => this.session.user()?.id);

  protected readonly query = signal('');
  /** Diálogo: undefined = cerrado, null = nota nueva. */
  protected readonly editing = signal<Note | null | undefined>(undefined);
  protected readonly title = signal('');
  protected readonly text = signal('');
  protected readonly pinned = signal(false);
  protected readonly personal = signal(false);
  protected readonly busy = signal(false);
  protected readonly formError = signal('');

  private readonly memberNames = computed(() => new Map(this.store.members().map((m) => [m.id, m.name])));

  /** Las que coinciden con la búsqueda (título o texto, sin importar tildes ni mayúsculas). */
  protected readonly visible = computed(() => {
    const q = productKey(this.query());
    const notes = this.store.notes();
    return q ? notes.filter((n) => productKey(`${n.title} ${n.text}`).includes(q)) : notes;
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

  /** Solo quien la creó puede hacerla personal (o volver a compartirla). */
  protected canChangePersonal(): boolean {
    const n = this.editing();
    return !n || n.createdById === this.me();
  }

  protected open(n: Note | null) {
    this.title.set(n?.title ?? '');
    this.text.set(n?.text ?? '');
    this.pinned.set(n?.pinned ?? false);
    this.personal.set(n?.personal ?? false);
    this.formError.set('');
    this.busy.set(false);
    this.editing.set(n);
  }

  protected async togglePin(n: Note) {
    this.store.error.set(null);
    try {
      await this.store.update(n.id, { pinned: !n.pinned });
    } catch (err) {
      this.store.error.set(errorMessage(err, 'No se pudo fijar.'));
    }
  }

  protected async save() {
    if (this.busy()) return;
    if (!this.title().trim()) return this.formError.set('Escribe el título.');
    const n = this.editing();
    const input = { title: this.title(), text: this.text(), pinned: this.pinned(), ...(this.canChangePersonal() ? { personal: this.personal() } : {}) };
    this.busy.set(true);
    try {
      if (n) await this.store.update(n.id, input);
      else await this.store.create(input);
      this.editing.set(undefined);
    } catch (err) {
      this.formError.set(errorMessage(err, 'No se pudo guardar. Revisa la conexión y vuelve a intentarlo.'));
    } finally {
      this.busy.set(false);
    }
  }

  protected async remove() {
    const n = this.editing();
    if (!n || !confirm(`¿Borrar la nota «${n.title}»?`)) return;
    try {
      await this.store.remove(n.id);
      this.editing.set(undefined);
    } catch (err) {
      this.formError.set(errorMessage(err, 'No se pudo borrar.'));
    }
  }
}
