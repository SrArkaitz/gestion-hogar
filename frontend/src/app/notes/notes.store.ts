import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Member, Note, NoteInput } from '@hogar/shared';
import { firstValueFrom } from 'rxjs';
import { errorMessage } from '../core/errors';
import { HouseholdsService } from '../core/households.service';

/** Notas y miembros de la casa activa. */
@Injectable({ providedIn: 'root' })
export class NotesStore {
  private readonly http = inject(HttpClient);
  private readonly households = inject(HouseholdsService);
  private householdId: string | null = null;

  readonly notes = signal<Note[]>([]);
  readonly members = signal<Member[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  private get api() {
    return `/api/households/${this.householdId}/notes`;
  }

  async load(householdId: string): Promise<void> {
    if (this.householdId !== householdId) this.notes.set([]);
    this.householdId = householdId;
    this.loading.set(true);
    try {
      const [notes, household] = await Promise.all([
        firstValueFrom(this.http.get<Note[]>(this.api)),
        this.households.get(householdId),
      ]);
      if (this.householdId !== householdId) return;
      this.notes.set(notes);
      this.members.set(household.members);
      this.error.set(null);
    } catch (err) {
      if (this.householdId === householdId) this.error.set(errorMessage(err, 'No se pudieron cargar las notas.'));
    } finally {
      if (this.householdId === householdId) this.loading.set(false);
    }
  }

  async create(input: NoteInput): Promise<Note> {
    const note = await firstValueFrom(this.http.post<Note>(this.api, input));
    this.notes.update((list) => sorted([note, ...list]));
    return note;
  }

  async update(id: string, patch: Partial<NoteInput>): Promise<Note> {
    const note = await firstValueFrom(this.http.patch<Note>(`${this.api}/${id}`, patch));
    this.notes.update((list) => sorted(list.map((n) => (n.id === id ? note : n))));
    return note;
  }

  async remove(id: string): Promise<void> {
    await firstValueFrom(this.http.delete(`${this.api}/${id}`));
    this.notes.update((list) => list.filter((n) => n.id !== id));
  }
}

/** Fijadas primero y luego la última que se ha cambiado (igual que el servidor). */
function sorted(list: Note[]): Note[] {
  return [...list].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt));
}
