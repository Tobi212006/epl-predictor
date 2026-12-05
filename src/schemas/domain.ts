import { z } from 'zod';

export const TeamPairSchema = z
  .object({
    home_team_id: z.string().min(2).max(40).regex(/^[a-z0-9-]+$/),
    away_team_id: z.string().min(2).max(40).regex(/^[a-z0-9-]+$/),
  })
  .refine((d) => d.home_team_id !== d.away_team_id, {
    message: 'Home and away clubs must be distinct.',
  });

export const TacticalSetupExportSchema = z.object({
  version: z.number().int().min(1).max(10).default(1),
  teamId: z.string().min(2).max(40),
  formation: z.string().min(3).max(32),
  phase: z.enum([
    'base',
    'in_possession',
    'out_of_possession',
    'attack_transition',
    'defensive_transition',
  ]),
  sliders: z.object({
    lineHeight: z.number().min(0).max(100),
    pressingIntensity: z.number().min(0).max(100),
    width: z.number().min(0).max(100),
    passingDirectness: z.number().min(0).max(100),
    tempo: z.number().min(0).max(100),
    buildupStyle: z.number().min(0).max(100),
    transitionSpeed: z.number().min(0).max(100),
    attackingWidth: z.number().min(0).max(100),
    defensiveCompactness: z.number().min(0).max(100),
  }),
  players: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        short_name: z.string().min(1).max(48),
        shirt_number: z.number().int().min(1).max(99),
        role: z.string().min(1).max(20),
        x: z.number().min(0).max(100),
        y: z.number().min(0).max(100),
      }),
    )
    .length(11),
  annotations: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        type: z.enum(['arrow', 'run', 'zone']),
        x1: z.number().min(0).max(100),
        y1: z.number().min(0).max(100),
        x2: z.number().min(0).max(100),
        y2: z.number().min(0).max(100),
        label: z.string().max(80),
      }),
    )
    .max(24)
    .default([]),
});

export const SeasonSimulatorConfigSchema = z.object({
  simulations: z.number().int().min(100).max(5000).default(1000),
  seed: z.number().int().min(1).max(99999999).default(202627),
  homeAdvantageBoost: z.number().min(-0.2).max(0.2).default(0),
});

export const AnalystChatRequestSchema = z.object({
  question: z.string().trim().min(2).max(800),
  fixtureId: z.string().max(64).optional(),
  teamId: z.string().max(40).optional(),
});

export type TacticalSetupExport = z.infer<typeof TacticalSetupExportSchema>;
export type SeasonSimulatorConfig = z.infer<typeof SeasonSimulatorConfigSchema>;
export type AnalystChatRequest = z.infer<typeof AnalystChatRequestSchema>;
