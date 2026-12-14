import { body } from './body';
import type { ToolDefinition } from './define';
import { exerciseSearch } from './exercises';
import { exerciseProgress } from './progress';
import { hevyApi } from './raw';
import { routines } from './routines';
import { weeklySummary } from './weekly';
import { workout, workouts } from './workouts';

export const tools: ToolDefinition<any>[] = [workouts, workout, exerciseProgress, weeklySummary, routines, exerciseSearch, body, hevyApi];
