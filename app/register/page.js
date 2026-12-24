'use client';

import { useState } from 'react';
import { supabase } from '../../lib/supabase';

export default function RegisterPage() {
  const [form, setForm] = useState({
    full_name: '',
    pes_username: '',
    position: 'MID',
    photo_url: '',
  });
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.full_name.trim() || !form.pes_username.trim()) return;

    setLoading(true);
    setErrorMsg('');

    const { error } = await supabase.from('players').insert([
      {
        full_name: form.full_name.trim(),
        pes_username: form.pes_username.trim(),
        position: form.position,
        photo_url: form.photo_url.trim() || null,
        is_captain: false,
       status: 'registered',
        base_price: 200,
        sold_price: 0,
      },
    ]);

    setLoading(false);

    if (error) {
      setErrorMsg(error.message);
    } else {
      setDone(true);
      setForm({ full_name: '', pes_username: '', position: 'MID', photo_url: '' });
    }
  };

  return (
    <div className="min-h-screen bg-[#080405] text-white flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#12090c] border border-red-900/60 rounded-2xl p-6 shadow-2xl">
        <div className="text-center mb-6">
          <div className="inline-block px-3 py-1 rounded-full bg-red-600/20 border border-red-500/40 text-red-400 text-[10px] font-black uppercase tracking-widest mb-2">
            Butchers Liga • Player Registration
          </div>
          <h1 className="text-2xl font-black uppercase tracking-tight">
            Tournament Register
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Register your details to enter the live auction pool
          </p>
        </div>

        {done ? (
          <div className="text-center py-6 space-y-4">
            <div className="w-14 h-14 mx-auto rounded-full bg-emerald-600/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 text-2xl font-black">
              ✓
            </div>
            <div>
              <h2 className="text-lg font-black text-emerald-400 uppercase">
                Registration Complete!
              </h2>
              <p className="text-xs text-zinc-400 mt-1">
                Your details have been added to the Butchers Liga auction pool.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDone(false)}
              className="w-full py-2.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 rounded-xl text-xs font-bold uppercase"
            >
              Register Another Player
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-950/60 border border-red-800/60 text-red-300 text-xs font-bold">
                Error: {errorMsg}
              </div>
            )}

            <div>
              <label className="block text-[11px] font-bold uppercase text-zinc-400 mb-1">
                Full Name *
              </label>
              <input
                required
                type="text"
                placeholder="e.g. Rahul K"
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                className="w-full bg-[#0b0507] border border-red-950 focus:border-red-500 rounded-xl px-3.5 py-2.5 text-sm outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-zinc-400 mb-1">
                eFootball / PES Username *
              </label>
              <input
                required
                type="text"
                placeholder="e.g. rahul_pes"
                value={form.pes_username}
                onChange={(e) => setForm({ ...form, pes_username: e.target.value })}
                className="w-full bg-[#0b0507] border border-red-950 focus:border-red-500 rounded-xl px-3.5 py-2.5 text-sm outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-zinc-400 mb-1">
                Preferred Position *
              </label>
              <select
                value={form.position}
                onChange={(e) => setForm({ ...form, position: e.target.value })}
                className="w-full bg-[#0b0507] border border-red-950 focus:border-red-500 rounded-xl px-3.5 py-2.5 text-sm outline-none"
              >
                <option value="FWD">FWD (Forward)</option>
                <option value="MID">MID (Midfielder)</option>
                <option value="DEF">DEF (Defender)</option>
                <option value="GK">GK (Goalkeeper)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-zinc-400 mb-1">
                Photo URL (Optional)
              </label>
              <input
                type="url"
                placeholder="https://..."
                value={form.photo_url}
                onChange={(e) => setForm({ ...form, photo_url: e.target.value })}
                className="w-full bg-[#0b0507] border border-red-950 focus:border-red-500 rounded-xl px-3.5 py-2.5 text-sm outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white font-black rounded-xl text-xs uppercase tracking-wider transition"
            >
              {loading ? 'Submitting...' : 'Submit Registration'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
