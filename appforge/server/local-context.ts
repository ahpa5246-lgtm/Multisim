import type { GuildRun, RepositoryResearch, TargetReferences, ToolInventory } from '../src/contracts.ts';

export function compactResearch(research?: RepositoryResearch): RepositoryResearch | undefined {
  return research && { ...research, candidates: research.candidates.slice(0, 4).map(candidate => ({
    ...candidate, description: candidate.description.slice(0, 180),
    documentation: candidate.documentation?.slice(0, 300), rootEntries: candidate.rootEntries?.slice(0, 10),
  })) };
}

export function compactReferences(references?: TargetReferences): TargetReferences | undefined {
  return references && { ...references, sources: references.sources.slice(0, 4).map(source => ({
    ...source, excerpt: source.excerpt.slice(0, 180),
  })), images: references.images.slice(0, 2) };
}

export function compactInventory(inventory?: ToolInventory): ToolInventory | undefined {
  return inventory && { summary: inventory.summary.slice(0, 350), tools: inventory.tools.map(tool => ({
    ...tool, workflow: tool.workflow.slice(0, 150),
    source: tool.source && { ...tool.source, excerpt: tool.source.excerpt?.slice(0, 220) },
  })) };
}

export function compactEvents(events: GuildRun['events']): GuildRun['events'] {
  return events.slice(-4).map(event => ({ ...event, detail: event.detail?.slice(0, 450) }));
}
