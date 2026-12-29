"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { deleteCategory, saveCategory } from "@/actions/tasks";
import { ColourPicker, ConfirmButton, ErrorText, Modal, TextField, useSubmit } from "@/components/ui";
import { hex, type Colour } from "@/lib/colours";
import { button, card } from "@/lib/styles";

type Category = { id: string; name: string; colour: string };

export function Categories({ categories }: { categories: Category[] }) {
  const [editing, setEditing] = useState<Partial<Category>>();
  return (
    <>
      <p className="mt-1 text-muted">Group tasks, like Uni or Training.</p>
      {categories.length > 0 && (
        <ul className={`mt-4 divide-y divide-line ${card}`}>
          {categories.map((c) => (
            <li key={c.id}>
              <button type="button" onClick={() => setEditing(c)} className="flex min-h-13 w-full items-center gap-3 px-5 text-left">
                <span aria-hidden="true" className="size-3 shrink-0 rounded-full" style={{ background: hex(c.colour) }} />
                <span className="min-w-0 break-words">{c.name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" onClick={() => setEditing({})} className={`${button.secondary} mt-4`}>
        <Plus size={18} aria-hidden="true" />
        Add category
      </button>
      {editing && <CategoryForm category={editing} onClose={() => setEditing(undefined)} />}
    </>
  );
}

function CategoryForm({ category, onClose }: { category: Partial<Category>; onClose: () => void }) {
  const [name, setName] = useState(category.name ?? "");
  const [colour, setColour] = useState((category.colour ?? "lavender") as Colour);
  const { pending, error, submit } = useSubmit();
  const { id } = category;
  return (
    <Modal title={id ? "Edit category" : "New category"} onClose={onClose}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit(() => saveCategory({ name, colour }, id), onClose);
        }}
      >
        <TextField label="Name" data-autofocus maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
        <ColourPicker value={colour} onChange={setColour} />
        <ErrorText>{error}</ErrorText>
        <div className="flex items-center justify-between gap-4">
          <button disabled={pending} className={button.primary}>Save</button>
          {id && <ConfirmButton label="Delete category" question="Its tasks stay, without a category." confirm="Delete" run={() => deleteCategory(id)} done={onClose} />}
        </div>
      </form>
    </Modal>
  );
}
