'use client';

import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';

export default function RegisterPage() {
  const [regOpen, setRegOpen] = useState(true);
  const [checkingStatus, setCheckingStatus] = useState(true);

  useEffect(() => {
    const checkStatus = async () => {
      const { data } = await supabase
        .from('tournament_settings')
        .select('registration_open')
        .limit(1)
        .single();
      if (data && data.registration_open === false) {
        setRegOpen(false);
      }
      setCheckingStatus(false);
    };
    checkStatus();
  }, []);
  const [form, setForm] = useState({
    full_name: '',
    whatsapp_number: '',
    highest_division: 'Div 1',
    highest_ranking: '',
    pes_username: '',
    photo_url: '',
  });
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      setForm((prev) => ({ ...prev, photo_url: reader.result }));
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.full_name.trim() || !form.whatsapp_number.trim()) return;

    setLoading(true);
    setErrorMsg('');

    const { error } = await supabase.from('players').insert([
      {
        full_name: form.full_name.trim(),
        whatsapp_number: form.whatsapp_number.trim(),
        highest_division: form.highest_division,
        highest_ranking: Number(form.highest_ranking) || 0,
        pes_username: form.pes_username.trim() || '',
        position: 'CF',
        photo_url: form.photo_url || '',
        is_captain: false,
        base_price: 200,
        sold_price: 0,
        status: 'registered',
      },
    ]);

    setLoading(false);

    if (error) {
      setErrorMsg(error.message);
    } else {
      setDone(true);
      setForm({
        full_name: '',
        whatsapp_number: '',
        highest_division: 'Div 1',
        highest_ranking: '',
        pes_username: '',
        photo_url: '',
      });
    }
  };

  if (checkingStatus) {
    return (
      <div className="min-h-screen bg-[#080405] text-zinc-400 flex items-center justify-center text-xs font-bold">
        Loading...
      </div>
    );
  }

  if (!regOpen) {
    return (
      <div className="min-h-screen bg-[#080405] text-white flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-[#12090c] border border-red-900/50 rounded-2xl p-8 text-center shadow-2xl">
          <img
            src="/logo.png"
            alt="Butchers Liga"
            className="w-20 h-20 mx-auto mb-4 rounded-2xl object-cover shadow-lg border border-red-900/50"
          />
          <div className="text-xs font-black tracking-widest uppercase text-red-500 mb-2">
            BUTCHERS LIGA
          </div>
          <h1 className="text-xl font-black uppercase text-white mb-2">
            REGISTRATION CLOSED
          </h1>
          <p className="text-xs text-zinc-400">
            Player registration for this season is now closed. Stay tuned for the live auction!
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#080405] text-white flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-[#12090c] border border-red-900/50 rounded-2xl p-6 shadow-2xl">
       <div className="text-center mb-6">
          <img
            src="/logo.png"
            alt="Butchers Liga"
            className="w-20 h-20 mx-auto mb-3 rounded-2xl object-cover shadow-lg border border-red-900/50"
          />
          <div className="text-xs font-black tracking-widest uppercase text-red-500 mb-1">
            BUTCHERS LIGA
          </div>
          <h1 className="text-xl font-black uppercase text-white mb-1">
            PLAYER REGISTRATION
          </h1>
          <p className="text-xs text-zinc-400">
            Enter your details to join the live auction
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

            <input
              required
              type="text"
              placeholder="Full Name *"
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              className="w-full bg-[#0b0507] border border-red-950 focus:border-red-500 rounded-xl px-4 py-2.5 text-sm outline-none"
            />

            <input
              required
              type="text"
              placeholder="WhatsApp Number *"
              value={form.whatsapp_number}
              onChange={(e) => setForm({ ...form, whatsapp_number: e.target.value })}
              className="w-full bg-[#0b0507] border border-red-950 focus:border-red-500 rounded-xl px-4 py-2.5 text-sm outline-none"
            />

            <div className="grid grid-cols-2 gap-3">
              <select
                value={form.highest_division}
                onChange={(e) => setForm({ ...form, highest_division: e.target.value })}
                className="bg-[#0b0507] border border-red-950 focus:border-red-500 rounded-xl px-4 py-2.5 text-sm outline-none"
              >
                <option value="Div 1">Division 1</option>
                <option value="Div 2">Division 2</option>
                <option value="Div 3">Division 3</option>
                <option value="Div 4">Division 4</option>
                <option value="Div 5+">Division 5+</option>
              </select>

              <input
                type="number"
                placeholder="Highest Ranking (eg: 8000)"
                value={form.highest_ranking}
                onChange={(e) => setForm({ ...form, highest_ranking: e.target.value })}
                className="bg-[#0b0507] border border-red-950 focus:border-red-500 rounded-xl px-4 py-2.5 text-sm outline-none"
              />
            </div>

            <input
              type="text"
              placeholder="eFootball / PES Username (Optional)"
              value={form.pes_username}
              onChange={(e) => setForm({ ...form, pes_username: e.target.value })}
              className="w-full bg-[#0b0507] border border-red-950 focus:border-red-500 rounded-xl px-4 py-2.5 text-sm outline-none"
            />

            
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white font-black rounded-xl text-xs uppercase tracking-wider transition"
            >
              {loading ? 'Submitting...' : 'SUBMIT REGISTRATION'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
