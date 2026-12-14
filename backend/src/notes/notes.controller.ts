import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { Note, User } from '@hogar/shared';
import { CurrentUser } from '../common/request';
import { HouseholdGuard } from '../households/household.guard';
import { Section, SectionGuard } from '../households/section.guard';
import { NotesService } from './notes.service';

@Controller('households/:householdId/notes')
@UseGuards(HouseholdGuard, SectionGuard)
@Section('notas')
export class NotesController {
  constructor(private readonly notes: NotesService) {}

  @Get()
  list(@Param('householdId') householdId: string, @CurrentUser() user: User): Promise<Note[]> {
    return this.notes.list(householdId, user.id);
  }

  @Post()
  create(@Param('householdId') householdId: string, @CurrentUser() user: User, @Body() body: unknown): Promise<Note> {
    return this.notes.create(householdId, user.id, body);
  }

  @Patch(':id')
  update(@Param('householdId') householdId: string, @Param('id') id: string, @CurrentUser() user: User, @Body() body: unknown): Promise<Note> {
    return this.notes.update(householdId, id, user.id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('householdId') householdId: string, @Param('id') id: string, @CurrentUser() user: User): Promise<void> {
    return this.notes.remove(householdId, id, user.id);
  }
}
