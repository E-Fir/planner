# Task Planner MCP Server

Model Context Protocol (MCP) server for hierarchical task planning with YAML support and @include functionality.

## Features

- **Hierarchical task structure** - Tasks can contain subtasks at any depth
- **YAML storage format** - Human-readable and easy to edit manually
- **@include support** - Split large task structures across multiple files  
- **Flexible task identification** - Find tasks by text, hash, or generated ID
- **Two specialized MCP tools** - `update_plan` for management, `view_plan` for viewing
- **Circular include protection** - Prevents infinite inclusion loops

## Installation

1. Clone and install dependencies:
```bash
cd ./planner
pnpm install
```

2. Build the project:
```bash
pnpm run build
```

3. Configure Claude Desktop by adding to your MCP settings:
```json
{
  "mcpServers": {
    "task-planner-mcp": {
      "command": "node",
      "args": ["dist/index.js"],
      "cwd": ".",
      "env": {
        "MCP_LOG_LEVEL": "info",
        "PLANNER_DATA_DIR": "./data",
        "PLANNER_DEFAULT_FILE": "tasks.yaml"
      }
    }
  }
}
```

## Usage

The planner provides two specialized MCP tools:

### Tool: `update_plan`

**Parameters:**
- `id` (string) - Task text or known ID to identify the task
- `action` (enum) - Action to perform: `"new"`, `"update"`, `"remove"`, `"done"`
- `args` (object) - Action-specific arguments

### Actions

#### Create a new task (`new`)
```json
{
  "id": "",
  "action": "new", 
  "args": {
    "text": "New task description",
    "parent_id": "task_abc123"
  }
}
```

#### Update existing task (`update`)
```json
{
  "id": "existing task text",
  "action": "update",
  "args": {
    "text": "Updated task description"
  }
}
```

#### Remove a task (`remove`)
```json
{
  "id": "task_abc123",
  "action": "remove",
  "args": {
    "cascade": true
  }
}
```

#### Mark task as done (`done`)
```json
{
  "id": "task to complete",
  "action": "done",
  "args": {
    "archive": false
  }
}
```

### Tool: `view_plan`

Get task list formatted as markdown with checkboxes.

**Parameters:**
- `task_filter` (array of strings, optional) - Filter by specific task IDs or text patterns
- `show_ids` (boolean, optional) - Show task IDs in parentheses (default: false)
- `show_completed` (boolean, optional) - Include completed tasks (default: true)  
- `max_depth` (number, optional) - Maximum nesting depth to display (1-10)

**Examples:**

#### Basic list
```json
{
  "show_completed": true
}
```

#### Show only incomplete tasks with IDs
```json
{
  "show_ids": true,
  "show_completed": false,
  "max_depth": 3
}
```

#### Filter by specific tasks
```json
{
  "task_filter": ["task_abc123", "Работа", "write"],
  "show_ids": true
}
```

**Output format:**
```markdown
- [ ] daily_routine
  - [x] Morning exercises  
  - [ ] Check email (task_abc123)
  - [ ] Work tasks
    - [ ] Write report
    - [x] Team meeting
```

## File Structure

### Basic YAML Structure
```yaml
daily_routine:
  - Morning exercises
  - Check email
  - Work tasks:
    - Write report
    - Team meeting
  - Evening routine:
    - Dinner
    - Plan tomorrow
```

### Using @include
```yaml
# main-tasks.yaml
project_management:
  - Planning phase
  - Development:
    - "@include development-tasks.yaml"
  - Testing phase

# development-tasks.yaml  
frontend_tasks:
  - UI design
  - Component development
  - Integration testing
backend_tasks:
  - API development
  - Database design
  - Performance optimization
```

## Configuration

Environment variables:
- `MCP_LOG_LEVEL` - Logging level (`debug`, `info`, `warn`, `error`)
- `MCP_TRANSPORT_TYPE` - Transport type (`stdio`, `http`) 
- `PLANNER_DATA_DIR` - Directory for task files (default: `./data`)
- `PLANNER_DEFAULT_FILE` - Default task file (default: `tasks.yaml`)

## Development

### Scripts
- `pnpm run build` - Build TypeScript to JavaScript
- `pnpm run start` - Start the MCP server
- `pnpm run start:stdio` - Start with stdio transport and debug logging
- `pnpm run dev` - Run in development mode with ts-node
- `pnpm run lint` - Run ESLint
- `pnpm run typecheck` - Run TypeScript type checking

### Project Structure
```
src/
├── config/           # Configuration management
├── mcp-server/       # MCP server and tools
│   └── tools/
│       └── updatePlan/
├── services/         # Core business logic
│   ├── task-loader.ts
│   ├── task-manager.ts
│   ├── include-resolver.ts
│   └── id-generator.ts
├── types/           # TypeScript type definitions
├── utils/           # Utilities (logging, error handling)
└── index.ts         # Main entry point
```

## Task Identification

Tasks can be identified in three ways:

1. **Full text match** - "Complete project documentation"
2. **Text hash** - 16-character SHA-256 hash of task text
3. **Random ID** - Generated ID like `task_abc123def456`

## Error Handling

The server provides detailed error responses:
```json
{
  "success": false,
  "message": "Task not found: invalid-id",
  "error": {
    "code": "TASK_NOT_FOUND",
    "details": {...}
  }
}
```

## Examples

See the `examples/` directory for sample YAML files demonstrating:
- Basic task hierarchies
- @include usage patterns
- Complex project structures

## Architecture

Built following MCP best practices:
- Clean separation of logic and registration
- Zod schema validation
- Structured error handling and logging
- Request context tracking

## License

MIT