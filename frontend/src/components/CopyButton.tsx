'use client';
import { useState } from 'react';
export default function CopyButton({ value, label }: { value: string; label: string }) {
  const [notice, setNotice] = useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setNotice('کپی شد.');
    } catch {
      setNotice('متن را انتخاب و دستی کپی کنید.');
    }
  }
  return (
    <div>
      <button type="button" className="dl-textlink" onClick={() => void copy()}>
        {label}
      </button>{' '}
      <span role="status">{notice}</span>
    </div>
  );
}
