import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect } from 'vitest';
import { JsonTreeView } from './JsonTreeView';

describe('JsonTreeView Component', () => {
  const sampleData = {
    name: 'ToolForge',
    version: 42,
    active: true,
    emptyObj: {},
    emptyArr: [],
    tags: ['react', 'vitest'],
    nested: {
      owner: 'Himanshul',
    },
  };

  it('renders primitives, keys, and values', () => {
    render(<JsonTreeView data={sampleData} />);

    expect(screen.getByText(/"name":/i)).toBeInTheDocument();
    expect(screen.getByText(/"ToolForge"/i)).toBeInTheDocument();
    expect(screen.getByText(/"version":/i)).toBeInTheDocument();
    expect(screen.getByText(/42/i)).toBeInTheDocument();
    expect(screen.getByText(/"active":/i)).toBeInTheDocument();
    expect(screen.getByText(/true/i)).toBeInTheDocument();
    expect(screen.getByText('{}')).toBeInTheDocument();
    expect(screen.getByText('[]')).toBeInTheDocument();
  });

  it('supports collapsing and expanding all nodes', async () => {
    const user = userEvent.setup();
    render(<JsonTreeView data={sampleData} />);

    // Click Collapse All
    const collapseAllBtn = screen.getByRole('button', { name: /collapse all/i });
    await user.click(collapseAllBtn);

    // Sub-keys should be folded
    expect(screen.queryByText(/"ToolForge"/i)).not.toBeInTheDocument();

    // Click Expand All
    const expandAllBtn = screen.getByRole('button', { name: /expand all/i });
    await user.click(expandAllBtn);

    // Sub-keys should be visible again
    expect(screen.getByText(/"ToolForge"/i)).toBeInTheDocument();
  });

  it('filters keys and values in real time', async () => {
    const user = userEvent.setup();
    render(<JsonTreeView data={sampleData} />);

    const filterInput = screen.getByPlaceholderText(/filter keys or values/i);
    await user.type(filterInput, 'Himanshul');

    expect(screen.getByText(/Himanshul/i)).toBeInTheDocument();
  });
});
