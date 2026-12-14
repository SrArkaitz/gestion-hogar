import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Note, NOTE_TEXT_MAX, NOTE_TITLE_MAX, NoteInput } from '@hogar/shared';
import { asObject, requiredText } from '../common/validation';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

type Row = Prisma.NoteGetPayload<object>;

const toNote = (r: Row): Note => ({
  id: r.id,
  title: r.title,
  text: r.text,
  pinned: r.pinned,
  personal: r.personal,
  createdById: r.createdById,
  updatedById: r.updatedById,
  createdAt: r.createdAt.toISOString(),
  updatedAt: r.updatedAt.toISOString(),
});

/**
 * Notas de una casa. Las de la casa las ve y las cambia cualquiera de sus miembros; las personales,
 * solo quien las creó (para los demás no existen). El HouseholdGuard ya ha comprobado que es miembro.
 */
@Injectable()
export class NotesService {
  constructor(private readonly prisma: PrismaService) {}

  /** Fijadas primero y luego la última que se ha cambiado. */
  async list(householdId: string, userId: string): Promise<Note[]> {
    const rows = await this.prisma.note.findMany({
      where: { householdId, ...visibleTo(userId) },
      orderBy: [{ pinned: 'desc' }, { updatedAt: 'desc' }],
    });
    return rows.map(toNote);
  }

  async create(householdId: string, userId: string, body: unknown): Promise<Note> {
    const input = validate(body, false);
    const row = await this.prisma.note.create({
      data: {
        householdId,
        title: input.title!,
        text: input.text ?? '',
        pinned: input.pinned ?? false,
        personal: input.personal ?? false,
        createdById: userId,
        updatedById: userId,
      },
    });
    return toNote(row);
  }

  async update(householdId: string, id: string, userId: string, body: unknown): Promise<Note> {
    const note = await this.find(householdId, id, userId);
    const patch = validate(body, true);
    // Hacerla personal la esconde a los demás: solo quien la creó.
    if (patch.personal === true && !note.personal && note.createdById !== userId) {
      throw new BadRequestException('Solo quien creó la nota puede hacerla personal');
    }
    // Fijar no cuenta como cambiarla: no se toca quién la editó.
    const onlyPin = Object.keys(patch).every((k) => k === 'pinned');
    const row = await this.prisma.note.update({
      where: { id },
      data: { ...patch, ...(onlyPin ? { updatedAt: note.updatedAt } : { updatedById: userId }) },
    });
    return toNote(row);
  }

  async remove(householdId: string, id: string, userId: string): Promise<void> {
    await this.find(householdId, id, userId);
    await this.prisma.note.delete({ where: { id } });
  }

  private async find(householdId: string, id: string, userId: string) {
    const note = await this.prisma.note.findFirst({ where: { id, householdId, ...visibleTo(userId) } });
    if (!note) throw new NotFoundException('La nota no existe');
    return note;
  }
}

function visibleTo(userId: string): Prisma.NoteWhereInput {
  return { OR: [{ personal: false }, { createdById: userId }] };
}

function validate(body: unknown, partial: boolean): Partial<NoteInput> {
  const b = asObject(body);
  const out: Partial<NoteInput> = {};
  if (b['title'] !== undefined || !partial) out.title = requiredText(b['title'], 'El título', NOTE_TITLE_MAX);
  if (b['text'] !== undefined) {
    if (typeof b['text'] !== 'string') throw new BadRequestException('El texto tiene que ser texto');
    const text = b['text'].replace(/\s+$/, '');
    if (text.length > NOTE_TEXT_MAX) throw new BadRequestException(`La nota no puede pasar de ${NOTE_TEXT_MAX} caracteres`);
    out.text = text;
  }
  for (const key of ['pinned', 'personal'] as const) {
    if (b[key] === undefined) continue;
    if (typeof b[key] !== 'boolean') throw new BadRequestException(`«${key === 'pinned' ? 'Fijada' : 'Personal'}» tiene que ser sí o no`);
    out[key] = b[key];
  }
  return out;
}
