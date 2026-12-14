'use client';
import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Trophy, Users, Gavel, Calendar, Award, Shield, UserPlus, CheckCircle, Play, Plus, Trash2, Lock, RefreshCw } from 'lucide-react';

export default function ButchersLigaApp() {
  const [activeTab, setActiveTab] = useState('auction');
  const [settings, setSettings] = useState({ tournament_name: 'Butchers Liga', match_format: 5, max_squad_size: 8, admin_pin: '1234', registration_open: true });
  const [teams, setTeams] = useState([]);
  const [players, setPlayers] = useState([]);
  const [auction, setAuction] = useState({ is_active: false, current_player_id: null, current_bid: 0, highest_bidder_team_id: null });
  const [matches, setMatches] = useState([]);
  const [subGames, setSubGames] = useState([]);
  const [lineups, setLineups] = useState([]);

  // Auth states (Admin or Captain)
  const [role, setRole] = useState('public'); // 'public', 'admin', 'captain'
  const [myTeamId, setMyTeamId] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [selectedLoginType, setSelectedLoginType] = useState('admin');
  const [selectedCaptainTeam, setSelectedCaptainTeam] = useState('');

  // Registration Form State
  const [regForm, setRegForm] = useState({ full_name: '', pes_username: '', whatsapp_number: '', position: 'CF', photo_url: '' });
  const [regSuccess, setRegSuccess] = useState(false);

  // Admin Create Team Form
  const [teamForm, setTeamForm] = useState({ name: '', captain_name: '', captain_pin: '', total_purse: 10000 });

  // Admin Create Match Form
  const [matchForm, setMatchForm] = useState({ match_number: 1, round_name: 'Group Stage', home_team_id: '', away_team_id: '' });

  // Fetch all data & subscribe to realtime
  const fetchAllData = async () => {
    const [setRes, teamRes, playRes, aucRes, matRes, subRes, linRes] = await Promise.all([
      supabase.from('tournament_settings').select('*').eq('id', 1).single(),
      supabase.from('teams').select('*').order('created_at', { ascending: true }),
      supabase.from('players').select('*').order('created_at', { ascending: true }),
      supabase.from('auction_state').select('*').eq('id', 1).single(),
      supabase.from('matches').select('*').order('match_number', { ascending: true }),
      supabase.from('match_sub_games').select('*').order('board_number', { ascending: true }),
      supabase.from('match_lineups').select('*')
    ]);
    if (setRes.data) setSettings(setRes.data);
    if (teamRes.data) setTeams(teamRes.data);
    if (playRes.data) setPlayers(playRes.data);
    if (aucRes.data) setAuction(aucRes.data);
    if (matRes.data) setMatches(matRes.data);
    if (subRes.data) setSubGames(subRes.data);
    if (linRes.data) setLineups(linRes.data);
  };

  useEffect(() => {
    fetchAllData();
    const channel = supabase.channel('realtime-tournament')
      .on('postgres_changes', { event: '*', schema: 'public' }, () => {
        fetchAllData();
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  // Login Handler
  const handleLogin = (e) => {
    e.preventDefault();
    if (selectedLoginType === 'admin') {
      if (pinInput === settings.admin_pin) {
        setRole('admin');
        setPinInput('');
        alert('Admin Login Successful!');
      } else {
        alert('Wrong Admin PIN!');
      }
    } else {
      const team = teams.find(t => t.id === selectedCaptainTeam);
      if (team && pinInput === team.captain_pin) {
        setRole('captain');
        setMyTeamId(team.id);
        setPinInput('');
        alert(`Welcome Captain of ${team.name}!`);
      } else {
        alert('Wrong Captain PIN!');
      }
    }
  };

  // Player Registration
  const handleRegisterPlayer = async (e) => {
    e.preventDefault();
    if (!regForm.full_name || !regForm.pes_username) return;
    await supabase.from('players').insert([{ ...regForm, base_price: 200, status: 'registered' }]);
    setRegForm({ full_name: '', pes_username: '', whatsapp_number: '', position: 'CF', photo_url: '' });
    setRegSuccess(true);
    setTimeout(() => setRegSuccess(false), 4000);
  };

  // Admin: Add Team + Captain
  const handleAddTeam = async (e) => {
    e.preventDefault();
    if (!teamForm.name || !teamForm.captain_name || !teamForm.captain_pin) return;
    const { data: newTeam } = await supabase.from('teams').insert([{
      name: teamForm.name,
      captain_name: teamForm.captain_name,
      captain_pin: teamForm.captain_pin,
      total_purse: Number(teamForm.total_purse),
      remaining_purse: Number(teamForm.total_purse)
    }]).select().single();

    if (newTeam) {
      await supabase.from('players').insert([{
        full_name: teamForm.captain_name,
        pes_username: `${teamForm.captain_name} (C)`,
        position: 'CAPTAIN',
        is_captain: true,
        status: 'sold',
        sold_price: 0,
        team_id: newTeam.id
      }]);
    }
    setTeamForm({ name: '', captain_name: '', captain_pin: '', total_purse: 10000 });
  };

  // Live Auction Actions
  const callPlayerToAuction = async (player) => {
    await supabase.from('players').update({ status: 'in_auction' }).eq('id', player.id);
    await supabase.from('auction_state').update({
      is_active: true,
      current_player_id: player.id,
      current_bid: player.base_price || 200,
      highest_bidder_team_id: null
    }).eq('id', 1);
  };

  const placeBid = async (teamId) => {
    const team = teams.find(t => t.id === teamId);
    const teamPlayersCount = players.filter(p => p.team_id === teamId).length;
    if (teamPlayersCount >= settings.max_squad_size) {
      alert(`Squad Full! Maximum ${settings.max_squad_size} players allowed.`);
      return;
    }
    const increment = auction.current_bid < 1000 ? 100 : 200;
    const nextBid = auction.highest_bidder_team_id ? auction.current_bid + increment : auction.current_bid;
    const slotsLeft = settings.max_squad_size - teamPlayersCount - 1;
    const minReserve = slotsLeft * 200;

    if (team.remaining_purse - nextBid < minReserve) {
      alert(`Purse limit! You need to keep at least ${minReserve} coins for remaining ${slotsLeft} player slots.`);
      return;
    }

    await supabase.from('auction_state').update({
      current_bid: nextBid,
      highest_bidder_team_id: teamId
    }).eq('id', 1);

    await supabase.from('bid_history').insert([{
      player_id: auction.current_player_id,
      team_id: teamId,
      bid_amount: nextBid
    }]);
  };

  const markPlayerSold = async () => {
    if (!auction.current_player_id || !auction.highest_bidder_team_id) {
      alert('No bids placed yet! Mark as Unsold if nobody bid.');
      return;
    }
    const winningTeam = teams.find(t => t.id === auction.highest_bidder_team_id);
    await supabase.from('players').update({
      status: 'sold',
      sold_price: auction.current_bid,
      team_id: winningTeam.id
    }).eq('id', auction.current_player_id);

    await supabase.from('teams').update({
      remaining_purse: winningTeam.remaining_purse - auction.current_bid
    }).eq('id', winningTeam.id);

    await supabase.from('auction_state').update({
      is_active: false,
      current_player_id: null,
      current_bid: 0,
      highest_bidder_team_id: null
    }).eq('id', 1);
  };

  const markPlayerUnsold = async () => {
    if (!auction.current_player_id) return;
    await supabase.from('players').update({ status: 'unsold' }).eq('id', auction.current_player_id);
    await supabase.from('auction_state').update({
      is_active: false,
      current_player_id: null,
      current_bid: 0,
      highest_bidder_team_id: null
    }).eq('id', 1);
  };

  // Match & Lineup Actions
  const handleCreateMatch = async (e) => {
    e.preventDefault();
    if (!matchForm.home_team_id || !matchForm.away_team_id || matchForm.home_team_id === matchForm.away_team_id) return;
    const { data: newMatch } = await supabase.from('matches').insert([{
      match_number: Number(matchForm.match_number),
      round_name: matchForm.round_name,
      home_team_id: matchForm.home_team_id,
      away_team_id: matchForm.away_team_id,
      status: 'lineup_open'
    }]).select().single();

    if (newMatch) {
      const boards = Array.from({ length: settings.match_format }, (_, i) => ({
        match_id: newMatch.id,
        board_number: i + 1,
        home_goals: 0,
        away_goals: 0
      }));
      await supabase.from('match_sub_games').insert(boards);
    }
    setMatchForm({ ...matchForm, match_number: Number(matchForm.match_number) + 1 });
  };

  const updateSubGameScore = async (subGame, homeGoals, awayGoals) => {
    await supabase.from('match_sub_games').update({
      home_goals: Number(homeGoals),
      away_goals: Number(awayGoals)
    }).eq('id', subGame.id);

    const allBoards = subGames.map(sg => sg.id === subGame.id ? { ...sg, home_goals: Number(homeGoals), away_goals: Number(awayGoals) } : sg)
      .filter(sg => sg.match_id === subGame.match_id);

    let hWins = 0, aWins = 0, hGoals = 0, aGoals = 0;
    allBoards.forEach(b => {
      hGoals += b.home_goals;
      aGoals += b.away_goals;
      if (b.home_goals > b.away_goals) hWins++;
      else if (b.away_goals > b.home_goals) aWins++;
    });

    await supabase.from('matches').update({
      home_boards_won: hWins,
      away_boards_won: aWins,
      home_total_goals: hGoals,
      away_total_goals: aGoals
    }).eq('id', subGame.match_id);
  };

  const assignBoardPlayer = async (subGameId, side, playerId) => {
    const field = side === 'home' ? 'home_player_id' : 'away_player_id';
    await supabase.from('match_sub_games').update({ [field]: playerId || null }).eq('id', subGameId);
  };

  // Calculations: Points Table
  const pointsTable = teams.map(team => {
    const completed = matches.filter(m => m.status === 'completed' && (m.home_team_id === team.id || m.away_team_id === team.id));
    let p = completed.length, w = 0, d = 0, l = 0, gf = 0, ga = 0;
    completed.forEach(m => {
      const isHome = m.home_team_id === team.id;
      const myBoards = isHome ? m.home_boards_won : m.away_boards_won;
      const oppBoards = isHome ? m.away_boards_won : m.home_boards_won;
      gf += isHome ? m.home_total_goals : m.away_total_goals;
      ga += isHome ? m.away_total_goals : m.home_total_goals;
      if (myBoards > oppBoards) w++;
      else if (myBoards === oppBoards) d++;
      else l++;
    });
    return { ...team, p, w, d, l, gf, ga, gd: gf - ga, pts: w * 3 + d };
  }).sort((a, b) => b.pts - a.pts || b.gd - a.gd || b.gf - a.gf);

  // Calculations: Top Scorers & MVP
  const playerStats = players.map(player => {
    let goals = 0, wins = 0, games = 0;
    subGames.forEach(sg => {
      const parentMatch = matches.find(m => m.id === sg.match_id);
      if (parentMatch?.status !== 'completed') return;
      if (sg.home_player_id === player.id) {
        games++;
        goals += sg.home_goals;
        if (sg.home_goals > sg.away_goals) wins++;
      } else if (sg.away_player_id === player.id) {
        games++;
        goals += sg.away_goals;
        if (sg.away_goals > sg.home_goals) wins++;
      }
    });
    const mvpAwards = matches.filter(m => m.status === 'completed' && m.mvp_player_id === player.id).length;
    const mvpScore = (mvpAwards * 10) + (wins * 3) + (goals * 2);
    return { ...player, goals, wins, games, mvpAwards, mvpScore };
  });

  const topScorers = [...playerStats].filter(p => p.goals > 0).sort((a, b) => b.goals - a.goals || b.wins - a.wins);
  const mvpList = [...playerStats].filter(p => p.mvpScore > 0).sort((a, b) => b.mvpScore - a.mvpScore || b.goals - a.goals);

  const currentAuctionPlayer = players.find(p => p.id === auction.current_player_id);
  const highestBidderTeam = teams.find(t => t.id === auction.highest_bidder_team_id);

  return (
    <div className="max-w-6xl mx-auto px-4 py-6">
      {/* Header */}
      <header className="flex flex-col md:flex-row justify-between items-center bg-slate-900/90 border border-slate-800 rounded-2xl p-5 mb-6 gap-4">
        <div className="flex items-center gap-3">
          <div className="bg-emerald-500/20 p-3 rounded-xl border border-emerald-500/30">
            <Trophy className="w-8 h-8 text-emerald-400" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-white">{settings.tournament_name}</h1>
            <p className="text-xs text-slate-400">Official eFootball {settings.match_format}v{settings.match_format} Clan Tournament • Max Squad: {settings.max_squad_size}</p>
          </div>
        </div>

        {/* Role Badge / Quick Login */}
        <div className="flex items-center gap-2">
          {role !== 'public' ? (
            <div className="flex items-center gap-3 bg-emerald-950/60 border border-emerald-700/50 px-4 py-2 rounded-xl">
              <span className="text-xs font-semibold text-emerald-300 uppercase">
                {role === 'admin' ? '🛡️ Admin Mode' : `👑 Captain: ${teams.find(t => t.id === myTeamId)?.name}`}
              </span>
              <button onClick={() => { setRole('public'); setMyTeamId(''); }} className="text-xs bg-slate-800 hover:bg-slate-700 px-2.5 py-1 rounded-lg text-slate-300">
                Logout
              </button>
            </div>
          ) : (
            <button onClick={() => setActiveTab('login')} className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-sm px-4 py-2 rounded-xl border border-slate-700">
              <Lock className="w-4 h-4 text-amber-400" /> Admin / Captain Login
            </button>
          )}
        </div>
      </header>

      {/* Navigation Tabs */}
      <nav className="flex flex-wrap gap-2 mb-6 bg-slate-900/60 p-2 rounded-2xl border border-slate-800/80">
        {[
          { id: 'auction', label: 'Live Auction', icon: Gavel },
          { id: 'register', label: 'Player Registration', icon: UserPlus },
          { id: 'squads', label: 'Teams & Squads', icon: Users },
          { id: 'fixtures', label: `Fixtures (${settings.match_format}v${settings.match_format})`, icon: Calendar },
          { id: 'standings', label: 'Points Table', icon: Shield },
          { id: 'stats', label: 'Top Scorers & MVP', icon: Award },
          ...(role === 'admin' ? [{ id: 'admin', label: 'Admin Control', icon: Lock }] : [])
        ].map(tab => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition ${
                activeTab === tab.id ? 'bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/20' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Icon className="w-4 h-4" /> {tab.label}
            </button>
          );
        })}
      </nav>

      {/* TAB 1: LIVE AUCTION */}
      {activeTab === 'auction' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Live Stage */}
          <div className="lg:col-span-2 bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950/30 border border-slate-800 rounded-2xl p-6">
            <div className="flex justify-between items-center mb-4">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-red-500/20 text-red-400 border border-red-500/30">
                <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" /> LIVE AUCTION ROOM
              </span>
              <span className="text-xs text-slate-400">Available Pool: {players.filter(p => p.status === 'registered').length} Players</span>
            </div>

            {auction.is_active && currentAuctionPlayer ? (
              <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-6 text-center">
                <span className="inline-block px-3 py-1 bg-amber-500/20 text-amber-300 rounded-lg text-xs font-bold mb-2">
                  POSITION: {currentAuctionPlayer.position}
                </span>
                <h2 className="text-3xl font-black text-white mb-1">{currentAuctionPlayer.full_name}</h2>
                <p className="text-sm text-slate-400 mb-6">PES ID: <span className="text-emerald-400 font-mono">{currentAuctionPlayer.pes_username}</span></p>

                <div className="grid grid-cols-2 gap-4 max-w-md mx-auto mb-6">
                  <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl">
                    <p className="text-xs text-slate-400 uppercase">Current Bid</p>
                    <p className="text-3xl font-black text-emerald-400">{auction.current_bid}</p>
                  </div>
                  <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl">
                    <p className="text-xs text-slate-400 uppercase">Highest Bidder</p>
                    <p className="text-lg font-bold text-amber-400 truncate mt-1">
                      {highestBidderTeam ? highestBidderTeam.name : 'No Bids Yet'}
                    </p>
                  </div>
                </div>

                {/* Captain Bid Button */}
                {role === 'captain' && myTeamId && (
                  <button
                    onClick={() => placeBid(myTeamId)}
                    disabled={auction.highest_bidder_team_id === myTeamId}
                    className="w-full max-w-md py-4 rounded-xl font-black text-lg bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 transition shadow-lg shadow-emerald-500/20"
                  >
                    {auction.highest_bidder_team_id === myTeamId
                      ? 'YOU HOLD HIGHEST BID'
                      : `BID ${auction.highest_bidder_team_id ? auction.current_bid + (auction.current_bid < 1000 ? 100 : 200) : auction.current_bid} COINS`}
                  </button>
                )}

                {/* Admin Auction Controls */}
                {role === 'admin' && (
                  <div className="mt-6 pt-6 border-t border-slate-800">
                    <p className="text-xs text-slate-400 mb-3">Admin Quick Bid (On Behalf of Team):</p>
                    <div className="flex flex-wrap justify-center gap-2 mb-4">
                      {teams.map(t => (
                        <button
                          key={t.id}
                          onClick={() => placeBid(t.id)}
                          className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 rounded-lg text-xs font-semibold border border-slate-700"
                        >
                          + Bid {t.name}
                        </button>
                      ))}
                    </div>
                    <div className="flex justify-center gap-3">
                      <button onClick={markPlayerSold} className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 rounded-xl font-bold text-sm">
                        ✅ SOLD!
                      </button>
                      <button onClick={markPlayerUnsold} className="px-6 py-2.5 bg-rose-600 hover:bg-rose-500 rounded-xl font-bold text-sm">
                        ❌ UNSOLD
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-12 bg-slate-950/50 rounded-2xl border border-dashed border-slate-800">
                <Gavel className="w-12 h-12 text-slate-600 mx-auto mb-3" />
                <p className="text-slate-400 font-medium">Waiting for Admin to call the next player...</p>
              </div>
            )}

            {/* Admin Player Queue */}
            {role === 'admin' && (
              <div className="mt-6">
                <h3 className="text-sm font-bold text-slate-300 mb-3">Call Next Player to Auction:</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
                  {players.filter(p => p.status === 'registered' || p.status === 'unsold').map(p => (
                    <div key={p.id} className="flex justify-between items-center bg-slate-950 border border-slate-800 p-3 rounded-xl">
                      <div>
                        <p className="text-sm font-bold">{p.full_name} <span className="text-xs text-amber-400">({p.position})</span></p>
                        <p className="text-xs text-slate-500">{p.pes_username} {p.status === 'unsold' && '• [Unsold]'}</p>
                      </div>
                      <button onClick={() => callPlayerToAuction(p)} className="px-3 py-1.5 bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500 hover:text-slate-950 rounded-lg text-xs font-bold transition">
                        Call
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Sidebar: Team Purses */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <h3 className="text-base font-bold mb-4 flex items-center gap-2">
              <Shield className="w-4 h-4 text-emerald-400" /> Team Purse & Squad Slots
            </h3>
            <div className="space-y-3">
              {teams.map(team => {
                const count = players.filter(p => p.team_id === team.id).length;
                return (
                  <div key={team.id} className="bg-slate-950 border border-slate-800 p-3.5 rounded-xl">
                    <div className="flex justify-between items-center mb-1">
                      <span className="font-bold text-sm">{team.name}</span>
                      <span className="text-xs font-mono bg-emerald-500/10 text-emerald-400 px-2 py-0.5 rounded">
                        {team.remaining_purse} coins
                      </span>
                    </div>
                    <div className="flex justify-between text-xs text-slate-400">
                      <span>Capt: {team.captain_name}</span>
                      <span>Squad: {count}/{settings.max_squad_size}</span>
                    </div>
                  </div>
                );
              })}
              {teams.length === 0 && <p className="text-xs text-slate-500">No teams added yet. Admin can add teams in Admin Control.</p>}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PLAYER REGISTRATION */}
      {activeTab === 'register' && (
        <div className="max-w-lg mx-auto bg-slate-900 border border-slate-800 rounded-2xl p-6">
          <h2 className="text-xl font-bold mb-1">Player Registration</h2>
          <p className="text-xs text-slate-400 mb-6">Register your eFootball details to enter the {settings.tournament_name} Live Auction.</p>

          {!settings.registration_open ? (
            <div className="p-4 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-300 text-sm">
              Player registration is currently closed by Admin.
            </div>
          ) : (
            <form onSubmit={handleRegisterPlayer} className="space-y-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Full Name *</label>
                <input required type="text" placeholder="e.g. Rahul K" value={regForm.full_name} onChange={e => setRegForm({ ...regForm, full_name: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm" />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">eFootball / PES In-Game Username *</label>
                <input required type="text" placeholder="e.g. KING_MESSI_10" value={regForm.pes_username} onChange={e => setRegForm({ ...regForm, pes_username: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Preferred Position</label>
                  <select value={regForm.position} onChange={e => setRegForm({ ...regForm, position: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm">
                    <option value="CF">CF / Forward</option>
                    <option value="AMF">AMF / Wing</option>
                    <option value="CMF">CMF / DMF</option>
                    <option value="CB">CB / Fullback</option>
                    <option value="GK">GK</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">WhatsApp Number</label>
                  <input type="text" placeholder="Optional" value={regForm.whatsapp_number} onChange={e => setRegForm({ ...regForm, whatsapp_number: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm" />
                </div>
              </div>
              <button type="submit" className="w-full py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl text-sm transition">
                Submit Registration
              </button>
              {regSuccess && (
                <div className="flex items-center gap-2 text-emerald-400 text-xs bg-emerald-500/10 p-3 rounded-xl border border-emerald-500/30">
                  <CheckCircle className="w-4 h-4" /> Registration successful! You are now in the auction pool.
                </div>
              )}
            </form>
          )}
        </div>
      )}

      {/* TAB 3: TEAMS & SQUADS */}
      {activeTab === 'squads' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {teams.map(team => {
            const squad = players.filter(p => p.team_id === team.id);
            return (
              <div key={team.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
                <div className="flex justify-between items-start mb-4 pb-3 border-b border-slate-800">
                  <div>
                    <h3 className="text-lg font-extrabold text-white">{team.name}</h3>
                    <p className="text-xs text-slate-400">Captain: {team.captain_name}</p>
                  </div>
                  <span className="text-xs bg-slate-800 px-2.5 py-1 rounded-lg font-semibold">
                    {squad.length} / {settings.max_squad_size}
                  </span>
                </div>
                <div className="space-y-2">
                  {squad.map(p => (
                    <div key={p.id} className="flex justify-between items-center text-sm bg-slate-950 px-3 py-2 rounded-lg border border-slate-800/80">
                      <span>{p.full_name} {p.is_captain && '👑'}</span>
                      <span className="text-xs text-emerald-400 font-mono">{p.is_captain ? 'CAPT' : `${p.sold_price}`}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 4: FIXTURES & 5v5 / 6v6 LINEUPS */}
      {activeTab === 'fixtures' && (
        <div className="space-y-6">
          {matches.map(match => {
            const homeTeam = teams.find(t => t.id === match.home_team_id);
            const awayTeam = teams.find(t => t.id === match.away_team_id);
            const boards = subGames.filter(sg => sg.match_id === match.id);
            const homeSquad = players.filter(p => p.team_id === match.home_team_id);
            const awaySquad = players.filter(p => p.team_id === match.away_team_id);

            return (
              <div key={match.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
                <div className="flex flex-wrap justify-between items-center gap-2 mb-4 pb-3 border-b border-slate-800">
                  <span className="text-xs font-bold uppercase text-emerald-400">Match #{match.match_number} • {match.round_name}</span>
                  <div className="flex items-center gap-2">
                    <span className={`text-xs px-2.5 py-1 rounded-full font-semibold ${match.status === 'completed' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}>
                      {match.status.toUpperCase()}
                    </span>
                    {role === 'admin' && (
                      <select
                        value={match.status}
                        onChange={async e => {
                          await supabase.from('matches').update({ status: e.target.value }).eq('id', match.id);
                        }}
                        className="bg-slate-950 border border-slate-700 text-xs rounded-lg px-2 py-1"
                      >
                        <option value="lineup_open">Lineup Open</option>
                        <option value="live">Live</option>
                        <option value="completed">Completed</option>
                      </select>
                    )}
                  </div>
                </div>

                {/* Main Scoreboard */}
                <div className="grid grid-cols-3 items-center text-center mb-6">
                  <div>
                    <h3 className="text-lg md:text-xl font-black">{homeTeam?.name || 'Home'}</h3>
                    <p className="text-xs text-slate-400">Goals: {match.home_total_goals}</p>
                  </div>
                  <div className="bg-slate-950 border border-slate-800 py-3 px-4 rounded-2xl">
                    <p className="text-2xl md:text-3xl font-black text-emerald-400">
                      {match.home_boards_won} - {match.away_boards_won}
                    </p>
                    <p className="text-[10px] text-slate-500 uppercase">Boards Won ({settings.match_format}v{settings.match_format})</p>
                  </div>
                  <div>
                    <h3 className="text-lg md:text-xl font-black">{awayTeam?.name || 'Away'}</h3>
                    <p className="text-xs text-slate-400">Goals: {match.away_total_goals}</p>
                  </div>
                </div>

                {/* Individual Boards (Starting 5 or 6) */}
                <div className="space-y-2">
                  {boards.map(board => {
                    const hPlayer = players.find(p => p.id === board.home_player_id);
                    const aPlayer = players.find(p => p.id === board.away_player_id);
                    const canEditHome = role === 'admin' || (role === 'captain' && myTeamId === match.home_team_id && match.status !== 'completed');
                    const canEditAway = role === 'admin' || (role === 'captain' && myTeamId === match.away_team_id && match.status !== 'completed');

                    return (
                      <div key={board.id} className="grid grid-cols-12 items-center gap-2 bg-slate-950 p-3 rounded-xl border border-slate-800/80 text-xs">
                        <div className="col-span-2 font-bold text-slate-400">Board {board.board_number}</div>

                        {/* Home Player */}
                        <div className="col-span-4">
                          {canEditHome ? (
                            <select value={board.home_player_id || ''} onChange={e => assignBoardPlayer(board.id, 'home', e.target.value)} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5">
                              <option value="">-- Select Starting --</option>
                              {homeSquad.map(p => <option key={p.id} value={p.id}>{p.full_name}</option>)}
                            </select>
                          ) : (
                            <span className="font-semibold">{hPlayer ? hPlayer.full_name : 'TBD'}</span>
                          )}
                        </div>

                        {/* Score */}
                        <div className="col-span-2 flex items-center justify-center gap-1">
                          {role === 'admin' ? (
                            <>
                              <input type="number" min="0" value={board.home_goals} onChange={e => updateSubGameScore(board, e.target.value, board.away_goals)} className="w-10 text-center bg-slate-900 border border-slate-700 rounded py-1 font-bold" />
                              <span>-</span>
                              <input type="number" min="0" value={board.away_goals} onChange={e => updateSubGameScore(board, board.home_goals, e.target.value)} className="w-10 text-center bg-slate-900 border border-slate-700 rounded py-1 font-bold" />
                            </>
                          ) : (
                            <span className="font-black text-sm text-emerald-400">{board.home_goals} - {board.away_goals}</span>
                          )}
                        </div>

                        {/* Away Player */}
                        <div className="col-span-4 text-right">
                          {canEditAway ? (
                            <select value={board.away_player_id || ''} onChange={e => assignBoardPlayer(board.id, 'away', e.target.value)} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5">
                              <option value="">-- Select Starting --</option>
                              {awaySquad.map(p => <option key={p.id} value={p.id}>{p.full_name}</option>)}
                            </select>
                          ) : (
                            <span className="font-semibold">{aPlayer ? aPlayer.full_name : 'TBD'}</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Admin MVP Selector for Match */}
                {role === 'admin' && (
                  <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-end gap-2 text-xs">
                    <span className="text-slate-400">Match MVP:</span>
                    <select
                      value={match.mvp_player_id || ''}
                      onChange={async e => {
                        await supabase.from('matches').update({ mvp_player_id: e.target.value || null }).eq('id', match.id);
                      }}
                      className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5"
                    >
                      <option value="">-- Select Man of the Match --</option>
                      {[...homeSquad, ...awaySquad].map(p => (
                        <option key={p.id} value={p.id}>{p.full_name}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            );
          })}
          {matches.length === 0 && <p className="text-center text-slate-500 py-10">No fixtures scheduled yet.</p>}
        </div>
      )}

      {/* TAB 5: POINTS TABLE */}
      {activeTab === 'standings' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-950 text-slate-400 text-xs uppercase">
                <tr>
                  <th className="px-4 py-3">#</th>
                  <th className="px-4 py-3">Team</th>
                  <th className="px-4 py-3 text-center">P</th>
                  <th className="px-4 py-3 text-center">W</th>
                  <th className="px-4 py-3 text-center">D</th>
                  <th className="px-4 py-3 text-center">L</th>
                  <th className="px-4 py-3 text-center">GF</th>
                  <th className="px-4 py-3 text-center">GA</th>
                  <th className="px-4 py-3 text-center">GD</th>
                  <th className="px-4 py-3 text-center text-emerald-400">PTS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {pointsTable.map((t, idx) => (
                  <tr key={t.id} className="hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-bold text-slate-400">{idx + 1}</td>
                    <td className="px-4 py-3 font-bold text-white">{t.name}</td>
                    <td className="px-4 py-3 text-center">{t.p}</td>
                    <td className="px-4 py-3 text-center text-emerald-400">{t.w}</td>
                    <td className="px-4 py-3 text-center">{t.d}</td>
                    <td className="px-4 py-3 text-center text-rose-400">{t.l}</td>
                    <td className="px-4 py-3 text-center">{t.gf}</td>
                    <td className="px-4 py-3 text-center">{t.ga}</td>
                    <td className="px-4 py-3 text-center">{t.gd > 0 ? `+${t.gd}` : t.gd}</td>
                    <td className="px-4 py-3 text-center font-black text-emerald-400 text-base">{t.pts}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 6: TOP SCORERS & MVP */}
      {activeTab === 'stats' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Golden Boot */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <h3 className="text-lg font-bold mb-4 text-amber-400 flex items-center gap-2">⚽ Golden Boot (Top Scorers)</h3>
            <div className="space-y-2">
              {topScorers.map((p, idx) => (
                <div key={p.id} className="flex justify-between items-center bg-slate-950 p-3 rounded-xl border border-slate-800">
                  <div>
                    <span className="font-bold text-slate-400 mr-2">#{idx + 1}</span>
                    <span className="font-bold text-white">{p.full_name}</span>
                    <span className="text-xs text-slate-500 ml-2">({teams.find(t => t.id === p.team_id)?.name})</span>
                  </div>
                  <span className="px-3 py-1 bg-amber-500/20 text-amber-300 font-black rounded-lg text-sm">{p.goals} Goals</span>
                </div>
              ))}
              {topScorers.length === 0 && <p className="text-xs text-slate-500">Goals will appear once matches are marked Completed.</p>}
            </div>
          </div>

          {/* Tournament MVP */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <h3 className="text-lg font-bold mb-4 text-emerald-400 flex items-center gap-2">🏆 Tournament MVP Leaderboard</h3>
            <div className="space-y-2">
              {mvpList.map((p, idx) => (
                <div key={p.id} className="flex justify-between items-center bg-slate-950 p-3 rounded-xl border border-slate-800">
                  <div>
                    <span className="font-bold text-slate-400 mr-2">#{idx + 1}</span>
                    <span className="font-bold text-white">{p.full_name}</span>
                    <p className="text-[11px] text-slate-400 ml-6">Wins: {p.wins} • Goals: {p.goals} • MOTM: {p.mvpAwards}</p>
                  </div>
                  <span className="px-3 py-1 bg-emerald-500/20 text-emerald-300 font-black rounded-lg text-sm">{p.mvpScore} Pts</span>
                </div>
              ))}
              {mvpList.length === 0 && <p className="text-xs text-slate-500">MVP rankings update automatically after completed matches.</p>}
            </div>
          </div>
        </div>
      )}

      {/* TAB 7: LOGIN */}
      {activeTab === 'login' && (
        <div className="max-w-md mx-auto bg-slate-900 border border-slate-800 rounded-2xl p-6">
          <h2 className="text-xl font-bold mb-4">Admin / Captain Login</h2>
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setSelectedLoginType('admin')} className={`py-2 rounded-xl text-sm font-bold border ${selectedLoginType === 'admin' ? 'bg-emerald-500 text-slate-950 border-emerald-500' : 'bg-slate-950 border-slate-800'}`}>
                Admin
              </button>
              <button type="button" onClick={() => setSelectedLoginType('captain')} className={`py-2 rounded-xl text-sm font-bold border ${selectedLoginType === 'captain' ? 'bg-emerald-500 text-slate-950 border-emerald-500' : 'bg-slate-950 border-slate-800'}`}>
                Team Captain
              </button>
            </div>

            {selectedLoginType === 'captain' && (
              <div>
                <label className="block text-xs text-slate-400 mb-1">Select Your Team</label>
                <select required value={selectedCaptainTeam} onChange={e => setSelectedCaptainTeam(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm">
                  <option value="">-- Choose Team --</option>
                  {teams.map(t => <option key={t.id} value={t.id}>{t.name} ({t.captain_name})</option>)}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs text-slate-400 mb-1">Enter 4-Digit PIN (Default Admin PIN: 1234)</label>
              <input required type="password" placeholder="****" value={pinInput} onChange={e => setPinInput(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm" />
            </div>

            <button type="submit" className="w-full py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl text-sm">
              Login
            </button>
          </form>
        </div>
      )}

      {/* TAB 8: ADMIN CONTROL PANEL */}
      {activeTab === 'admin' && role === 'admin' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Tournament Format Settings */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <h3 className="text-base font-bold mb-4">⚙️ Tournament Format (5v5 / 6v6)</h3>
            <div className="space-y-3 text-sm">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Tournament Name</label>
                <input type="text" value={settings.tournament_name} onChange={e => setSettings({ ...settings, tournament_name: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Match Format</label>
                  <select value={settings.match_format} onChange={e => setSettings({ ...settings, match_format: Number(e.target.value) })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2">
                    <option value={5}>5 vs 5 (5 Lineup)</option>
                    <option value={6}>6 vs 6 (6 Lineup)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Max Squad Size (Incl. Capt)</label>
                  <input type="number" value={settings.max_squad_size} onChange={e => setSettings({ ...settings, max_squad_size: Number(e.target.value) })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Admin PIN</label>
                  <input type="text" value={settings.admin_pin} onChange={e => setSettings({ ...settings, admin_pin: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2" />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Player Registration</label>
                  <select value={settings.registration_open ? 'open' : 'closed'} onChange={e => setSettings({ ...settings, registration_open: e.target.value === 'open' })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2">
                    <option value="open">Open</option>
                    <option value="closed">Closed</option>
                  </select>
                </div>
              </div>
              <button
                onClick={async () => {
                  await supabase.from('tournament_settings').update(settings).eq('id', 1);
                  alert('Settings Saved!');
                }}
                className="w-full py-2.5 bg-emerald-500 text-slate-950 font-bold rounded-xl"
              >
                Save Settings
              </button>
            </div>
          </div>

          {/* Add Team & Captain */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <h3 className="text-base font-bold mb-4">➕ Add Team & Captain (6 or 8 Teams)</h3>
            <form onSubmit={handleAddTeam} className="space-y-3 text-sm">
              <input required type="text" placeholder="Team Name (e.g. Kerala Blasters)" value={teamForm.name} onChange={e => setTeamForm({ ...teamForm, name: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2" />
              <input required type="text" placeholder="Captain Name (Auto-added to squad)" value={teamForm.captain_name} onChange={e => setTeamForm({ ...teamForm, captain_name: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2" />
              <div className="grid grid-cols-2 gap-3">
                <input required type="text" placeholder="Captain 4-Digit PIN" value={teamForm.captain_pin} onChange={e => setTeamForm({ ...teamForm, captain_pin: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2" />
                <input required type="number" placeholder="Auction Purse (10000)" value={teamForm.total_purse} onChange={e => setTeamForm({ ...teamForm, total_purse: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2" />
              </div>
              <button type="submit" className="w-full py-2.5 bg-emerald-500 text-slate-950 font-bold rounded-xl">
                Create Team & Captain
              </button>
            </form>
          </div>

          {/* Create Fixture Match */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 md:col-span-2">
            <h3 className="text-base font-bold mb-4">📅 Schedule New Match Fixture</h3>
            <form onSubmit={handleCreateMatch} className="grid grid-cols-1 md:grid-cols-5 gap-3 text-sm">
              <input type="number" placeholder="Match #" value={matchForm.match_number} onChange={e => setMatchForm({ ...matchForm, match_number: e.target.value })} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2" />
              <input type="text" placeholder="Round (Group Stage)" value={matchForm.round_name} onChange={e => setMatchForm({ ...matchForm, round_name: e.target.value })} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2" />
              <select required value={matchForm.home_team_id} onChange={e => setMatchForm({ ...matchForm, home_team_id: e.target.value })} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2">
                <option value="">-- Home Team --</option>
                {teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              <select required value={matchForm.away_team_id} onChange={e => setMatchForm({ ...matchForm, away_team_id: e.target.value })} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2">
                <option value="">-- Away Team --</option>
                {teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              <button type="submit" className="bg-emerald-500 text-slate-950 font-bold rounded-xl py-2">
                Add Match
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
