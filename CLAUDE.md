# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a penalty shootout game ("Juego de Penales") built with React, TypeScript, Vite, and Supabase. The game supports both single-player (vs AI) and multiplayer modes.

## Common Commands

- **Development**: `npm run dev` - Start the Vite development server
- **Build**: `npm run build` - Build the production application
- **Lint**: `npm run lint` - Run ESLint to check for code issues
- **Preview**: `npm run preview` - Preview the production build locally

## Architecture

### Core Components
- `App.tsx` - Main application with game logic for single-player mode
- `MultiplayerGame.tsx` - Complete multiplayer game component with real-time functionality
- `supabase.ts` - Database client and TypeScript interfaces

### Game Structure
- **Single-player mode**: Turn-based penalty shootout against AI
- **Multiplayer mode**: Real-time penalty shootout between two players using Supabase
- **Game mechanics**: 5 rounds, alternating between kicking and saving, visual goal grid (1-5 positions)

### State Management
- React state for single-player game logic
- Supabase real-time updates for multiplayer games
- Game phases: waiting, selecting, revealing, finished

### Database (Supabase)
- Real-time multiplayer functionality
- Game codes for joining matches
- Polling mechanism for game state synchronization (500ms intervals)

### Styling
- Tailwind CSS for all styling
- Responsive design with mobile-first approach
- Gradient backgrounds and card-based UI components

## Environment Setup

Required environment variables in `.env`:
- `VITE_SUPABASE_URL` - Supabase project URL
- `VITE_SUPABASE_ANON_KEY` - Supabase anonymous key

## Development Notes

- Uses ES modules and modern TypeScript
- Strict TypeScript configuration with no unused parameters/locals
- ESLint configured with React hooks and React refresh plugins
- Canvas confetti library for goal celebrations
- Lucide React for consistent iconography