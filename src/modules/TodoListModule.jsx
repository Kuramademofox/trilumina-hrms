import React, { useState } from 'react';
import { CheckSquare, Square, Plus, Trash2, ListTodo, Sparkles } from 'lucide-react';
import { api } from '../api/client';
import { useHrms } from '../context/HrmsContext';
import { Card, SectionHeader, Badge, Button, InputField, SelectField } from '../components/UI';
import { getTodayIst, addDaysIso } from '../utils/istDate';

export function TodoWidget({ compact = false }) {
  const { todos, isOwner, notify, refreshData, theme } = useHrms();
  const isDark = theme === 'dark';

  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState('Medium');
  const [dueDate, setDueDate] = useState(() => addDaysIso(getTodayIst(), 1));
  const [filter, setFilter] = useState('All');

  if (isOwner) return null;

  const filtered = todos.filter((t) => {
    if (filter === 'Pending') return !t.done;
    if (filter === 'Done') return t.done;
    return true;
  });

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    try {
      await api('/api/todos', {
        method: 'POST',
        body: JSON.stringify({ title, priority, dueDate }),
      });
      await refreshData();
      setTitle('');
      notify('Task added to your To-Do list');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const toggleTodo = async (td) => {
    try {
      await api(`/api/todos/${td.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ done: !td.done }),
      });
      await refreshData();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const deleteTodo = async (td) => {
    try {
      await api(`/api/todos/${td.id}`, { method: 'DELETE' });
      await refreshData();
      notify('Removed task');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const shown = compact ? filtered.slice(0, 5) : filtered;

  return (
    <Card className="p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold flex items-center gap-2">
            <ListTodo className="w-4 h-4 text-indigo-500" />
            My To-Do List
          </h2>
          <p className="text-xs text-slate-500">
            Personal daily checklist synced with Turso Cloud
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {['All', 'Pending', 'Done'].map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                filter === f
                  ? 'bg-indigo-600 text-white'
                  : isDark
                  ? 'bg-[#1a1f33] text-slate-300'
                  : 'bg-slate-100 text-slate-600 hover:bg-indigo-50'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={handleAdd} className="flex flex-col sm:flex-row gap-2">
        <InputField
          placeholder="Add a personal task..."
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="flex-1"
        />
        {!compact && (
          <>
            <SelectField
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              options={['High', 'Medium', 'Low']}
              className="sm:w-32"
            />
            <InputField
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="sm:w-40"
            />
          </>
        )}
        <Button type="submit" size="sm" className="shrink-0">
          <Plus className="w-4 h-4" /> Add Task
        </Button>
      </form>

      {shown.length === 0 ? (
        <p className="py-6 text-center text-xs text-slate-500">
          No tasks here yet. Add your first to-do above.
        </p>
      ) : (
        <div className="space-y-2">
          {shown.map((td) => (
            <div
              key={td.id}
              className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
                isDark
                  ? 'bg-[#10131e] border-[#242a3d]'
                  : 'bg-white/80 border-indigo-200/70'
              }`}
            >
              <button
                type="button"
                onClick={() => toggleTodo(td)}
                className="flex items-center gap-3 text-left min-w-0 flex-1 cursor-pointer"
              >
                {td.done ? (
                  <CheckSquare className="w-4 h-4 text-emerald-500 shrink-0" />
                ) : (
                  <Square className="w-4 h-4 text-indigo-400 shrink-0" />
                )}
                <div className="min-w-0">
                  <p
                    className={`text-xs sm:text-sm font-medium truncate ${
                      td.done ? 'line-through text-slate-400' : ''
                    }`}
                  >
                    {td.title}
                  </p>
                  {td.dueDate && (
                    <p className="text-[10px] text-slate-500">Due {td.dueDate}</p>
                  )}
                </div>
              </button>

              <div className="flex items-center gap-2 shrink-0">
                <Badge
                  tone={
                    td.priority === 'High'
                      ? 'rose'
                      : td.priority === 'Medium'
                      ? 'amber'
                      : 'sky'
                  }
                >
                  {td.priority}
                </Badge>
                <button
                  type="button"
                  onClick={() => deleteTodo(td)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                  title="Delete task"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

export default function TodoListModule() {
  const { todos, isOwner, currentUser } = useHrms();

  if (isOwner) {
    return (
      <Card className="p-10 text-center space-y-2 max-w-lg mx-auto mt-6">
        <Sparkles className="w-6 h-6 text-indigo-500 mx-auto" />
        <h2 className="text-lg font-serif font-medium">Owner Account Mode</h2>
        <p className="text-xs text-slate-500">
          Personal To-Do lists are enabled for HR, Managers, and Employees.
        </p>
      </Card>
    );
  }

  const completed = todos.filter((t) => t.done).length;
  const pending = todos.length - completed;
  const highPriority = todos.filter((t) => !t.done && t.priority === 'High').length;

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="Personal Productivity"
        title="My To-Do List"
        subtitle={`Daily action items and reminders for ${currentUser.name}`}
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-4 border-t-4 border-t-indigo-500">
          <p className="text-xs text-slate-500">Total Tasks</p>
          <p className="text-2xl font-bold mt-1">{todos.length}</p>
        </Card>
        <Card className="p-4 border-t-4 border-t-amber-500">
          <p className="text-xs text-slate-500">Pending ({highPriority} High)</p>
          <p className="text-2xl font-bold mt-1 text-amber-500">{pending}</p>
        </Card>
        <Card className="p-4 border-t-4 border-t-emerald-500">
          <p className="text-xs text-slate-500">Completed</p>
          <p className="text-2xl font-bold mt-1 text-emerald-500">{completed}</p>
        </Card>
      </div>

      <TodoWidget />
    </div>
  );
}
