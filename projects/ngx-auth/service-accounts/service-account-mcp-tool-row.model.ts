import { BadgeColor } from '@service-soft/ui/badge';
import { McpToolSummaryModel } from 'zibri-contract';

/**
 * A tool of the MCP server as it shows in the list.
 */
export type ServiceAccountMcpToolRow = {
    /**
     * The tool.
     */
    tool: McpToolSummaryModel,
    /**
     * Whether the tool reads, in words.
     */
    kind: string,
    /**
     * The color of its badge, which tells a tool that proposes changes apart.
     */
    color: BadgeColor
};