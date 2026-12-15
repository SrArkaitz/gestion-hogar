import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Note, NOTE_TEXT_MAX } from '@hogar/shared';
import { asObject } from '../common/validation';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

type Row = Prisma.NoteGetPayload<object>;

const toNote = (r: Row): Note => ({
  id: r.id,
  text: r.text,
  createdById: r.createdById,
  updatedById: r.updatedById,
  createdAt: r.createdAt.toISOString(),
  updatedAt: r.updatedAt.toISOString(),
});

/** Notas rápidas de una casa: las ve y las cambia cualquiera de sus miembros (el HouseholdGuard ya lo ha comprobado). */
@Injectable()
export class NotesService {
  constructor(private readonly prisma: PrismaService) {}

  /** La última que se apuntó, primero. */
  async list(householdId: string): Promise<Note[]> {
    const rows = await this.prisma.note.findMany({ where: { householdId }, orderBy: { createdAt: 'desc' } });
    return rows.map(toNote);
  }

  async create(householdId: string, userId: string, body: unknown): Promise<Note> {
    const row = await this.prisma.note.create({
      data: { householdId, text: noteText(body), createdById: userId, updatedById: userId },
    });
    return toNote(row);
  }

  async update(householdId: string, id: string, userId: string, body: unknown): Promise<Note> {
    await this.find(householdId, id);
    const row = await this.prisma.note.update({ where: { id }, data: { text: noteText(body), updatedById: userId } });
    return toNote(row);
  }

  async remove(householdId: string, id: string): Promise<void> {
    await this.find(householdId, id);
    await this.prisma.note.delete({ where: { id } });
  }

  private async find(householdId: string, id: string) {
    const note = await this.prisma.note.findFirst({ where: { id, householdId } });
    if (!note) throw new NotFoundException('La nota no existe');
    return note;
  }
}

/** El texto, sin espacios ni líneas vacías al principio y al final (los saltos de dentro se respetan). */
function noteText(body: unknown): string {
  const value = asObject(body)['text'];
  if (typeof value !== 'string') throw new BadRequestException('La nota tiene que ser texto');
  const text = value.trim();
  if (!text) throw new BadRequestException('La nota está vacía');
  if (text.length > NOTE_TEXT_MAX) throw new BadRequestException(`La nota no puede pasar de ${NOTE_TEXT_MAX} caracteres`);
  return text;
}
