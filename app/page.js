'use client';
import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import {
  Trophy, Users, Gavel, Calendar, Award, Shield, UserPlus,
  CheckCircle, Lock, Home, MessageSquare, Copy, ExternalLink, Flame
} from 'lucide-react';

export default function ButchersLigaApp() {
  const [activeTab, setActiveTab] = useState('home');
  const [settings, setSettings] = useState({
    tournament_name: 'BUTCHERS LIGA',
    match_format: 5,
    max_squad_size: 8,
    admin_pin: '1234',
    registration_open: true,
    whatsapp_link: 'https://chat.whatsapp.com/',
    estd_year: 'ESTD. 2018'
  });
  const [teams, setTeams] = useState([]);
  const [players, setPlayers] = useState([]);
  const [auction, setAuction] = useState({
    is_active: false,
    current_player_id: null,
    current_bid: 0,
    highest_bidder_team_id: null
  });
  const [matches, setMatches] = useState([]);
  const [subGames, setSubGames] = useState([]);

  // Auth states
  const [role, setRole] = useState('public'); // 'public', 'admin', 'captain'
  const [myTeamId, setMyTeamId] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [selectedLoginType, setSelectedLoginType] = useState('admin');
  const [selectedCaptainTeam, setSelectedCaptainTeam] = useState('');

  // Forms
  const [regForm, setRegForm] = useState({ full_name: '', pes_username: '', whatsapp_number: '', position: 'CF' });
  const [regSuccess, setRegSuccess] = useState(false);
  const [teamForm, setTeamForm] = useState({ name: '', captain_name: '', captain_pin: '', total_purse: 10000 });
  const [matchForm, setMatchForm] = useState({ match_number: 1, round_name: 'Group Stage', home_team_id: '', away_team_id: '' });
  const [waType, setWaType] = useState('standings');
  const [copiedWa, setCopiedWa] = useState(false);

  const fetchAllData = async () => {
    const [setRes, teamRes, playRes, aucRes, matRes, subRes] = await Promise.all([
      supabase.from('tournament_settings').select('*').eq('id', 1).single(),
      supabase.from('teams').select('*').order('created_at', { ascending: true }),
      supabase.from('players').select('*').order('created_at', { ascending: true }),
      supabase.from('auction_state').select('*').eq('id', 1).single(),
      supabase.from('matches').select('*').order('match_number', { ascending: true }),
      supabase.from('match_sub_games').select('*').order('board_number', { ascending: true })
    ]);
    if (setRes.data) setSettings(prev => ({ ...prev, ...setRes.data }));
    if (teamRes.data) setTeams(teamRes.data);
    if (playRes.data) setPlayers(playRes.data);
    if (aucRes.data) setAuction(aucRes.data);
    if (matRes.data) setMatches(matRes.data);
    if (subRes.data) setSubGames(subRes.data);
  };

  useEffect(() => {
    fetchAllData();
    const channel = supabase.channel('realtime-butchers-liga')
      .on('postgres_changes', { event: '*', schema: 'public' }, () => fetchAllData())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  // Auth Handler
  const handleLogin = (e) => {
    e.preventDefault();
    if (selectedLoginType === 'admin') {
      if (pinInput === settings.admin_pin) {
        setRole('admin');
        setPinInput('');
        setActiveTab('admin');
      } else {
        alert('Wrong Admin PIN!');
      }
    } else {
      const team = teams.find(t => t.id === selectedCaptainTeam);
      if (team && pinInput === team.captain_pin) {
        setRole('captain');
        setMyTeamId(team.id);
        setPinInput('');
        setActiveTab('auction');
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
    setRegForm({ full_name: '', pes_username: '', whatsapp_number: '', position: 'CF' });
    setRegSuccess(true);
    setTimeout(() => setRegSuccess(false), 4000);
  };

  // Add Team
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

  // Auction Controls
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
      alert(`Purse limit! Keep at least ${minReserve} coins for ${slotsLeft} remaining slots.`);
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
      alert('No bids placed yet!');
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

  // Match & Lineups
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

  // Standings & Stats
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

  const playerStats = players.map(player => {
    let goals = 0, wins = 0;
    subGames.forEach(sg => {
      const parentMatch = matches.find(m => m.id === sg.match_id);
      if (parentMatch?.status !== 'completed') return;
      if (sg.home_player_id === player.id) {
        goals += sg.home_goals;
        if (sg.home_goals > sg.away_goals) wins++;
      } else if (sg.away_player_id === player.id) {
        goals += sg.away_goals;
        if (sg.away_goals > sg.home_goals) wins++;
      }
    });
    const mvpAwards = matches.filter(m => m.status === 'completed' && m.mvp_player_id === player.id).length;
    const mvpScore = (mvpAwards * 10) + (wins * 3) + (goals * 2);
    return { ...player, goals, wins, mvpAwards, mvpScore };
  });

  const topScorers = [...playerStats].filter(p => p.goals > 0).sort((a, b) => b.goals - a.goals || b.wins - a.wins);
  const mvpList = [...playerStats].filter(p => p.mvpScore > 0).sort((a, b) => b.mvpScore - a.mvpScore || b.goals - a.goals);

  // WhatsApp Preview Text Generator
  const generateWhatsAppText = () => {
    if (waType === 'standings') {
      let text = `🏆 *${settings.tournament_name} - POINTS TABLE* 🏆\n\n`;
      pointsTable.forEach((t, i) => {
        text += `${i + 1}. *${t.name}* — ${t.pts} Pts (P:${t.p} W:${t.w} D:${t.d} L:${t.l} GD:${t.gd > 0 ? `+${t.gd}` : t.gd})\n`;
      });
      return text;
    } else if (waType === 'results') {
      let text = `⚽ *${settings.tournament_name} - MATCH RESULTS* ⚽\n\n`;
      matches.filter(m => m.status === 'completed').forEach(m => {
        const h = teams.find(t => t.id === m.home_team_id)?.name || 'Home';
        const a = teams.find(t => t.id === m.away_team_id)?.name || 'Away';
        text += `• Match #${m.match_number}: *${h}* ${m.home_boards_won} - ${m.away_boards_won} *${a}*\n`;
      });
      return text;
    } else {
      let text = `🔥 *${settings.tournament_name} - TOP SCORERS* 🔥\n\n`;
      topScorers.slice(0, 10).forEach((p, i) => {
        text += `${i + 1}. *${p.full_name}* — ${p.goals} Goals\n`;
      });
      return text;
    }
  };

  const currentAuctionPlayer = players.find(p => p.id === auction.current_player_id);
  const highestBidderTeam = teams.find(t => t.id === auction.highest_bidder_team_id);
  const signedPlayersCount = players.filter(p => p.status === 'sold').length;
  const completedMatchesCount = matches.filter(m => m.status === 'completed').length;

  return (
    <div className="max-w-6xl mx-auto px-4 py-6">
      {/* Top Crimson Brand Header */}
      <header className="flex flex-col md:flex-row justify-between items-center bg-[#12090c]/95 border border-red-900/50 rounded-2xl p-5 mb-5 shadow-[0_0_35px_rgba(220,38,38,0.12)] gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-red-600 to-red-950 border border-red-500/40 flex items-center justify-center shadow-lg shadow-red-600/20">
            <Trophy className="w-7 h-7 text-white" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="px-2 py-0.5 text-[10px] font-black uppercase tracking-wider bg-red-600 text-white rounded">
                ESTD. 2018
              </span>
              <span className="px-2 py-0.5 text-[10px] font-bold uppercase bg-amber-500/15 text-amber-400 border border-amber-500/30 rounded">
                ⚡ LIVE HUB
              </span>
              {role !== 'public' && (
                <span className="text-xs font-semibold text-zinc-300">
                  • {role === 'admin' ? '🛡️ Admin Mode' : `👑 Captain: ${teams.find(t => t.id === myTeamId)?.name}`}
                </span>
              )}
            </div>
            <h1 className="text-2xl md:text-3xl font-black tracking-tight uppercase">
              <span className="text-white">BUTCHERS </span>
              <span className="text-red-500">LIGA</span>
            </h1>
          </div>
        </div>

        {/* Right Header Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => {
              navigator.clipboard.writeText(window.location.href);
              alert('Live Hub Link Copied!');
            }}
            className="flex items-center gap-1.5 bg-[#1b0d11] hover:bg-red-950/60 text-red-400 border border-red-900/60 text-xs font-bold px-3.5 py-2 rounded-xl transition"
          >
            <ExternalLink className="w-3.5 h-3.5" /> Live Link
          </button>

          {role !== 'public' ? (
            <button
              onClick={() => { setRole('public'); setMyTeamId(''); setActiveTab('home'); }}
              className="bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700 text-xs font-bold px-3.5 py-2 rounded-xl transition"
            >
              Switch Role (Logout)
            </button>
          ) : (
            <button
              onClick={() => setActiveTab('login')}
              className="flex items-center gap-1.5 bg-[#1b0d11] hover:bg-red-950/60 text-zinc-200 border border-red-900/60 text-xs font-bold px-3.5 py-2 rounded-xl transition"
            >
              <Lock className="w-3.5 h-3.5 text-red-500" /> Switch Role
            </button>
          )}
        </div>
      </header>

      {/* Navigation Pill Bar */}
      <nav className="flex flex-wrap items-center justify-between gap-1.5 mb-6 bg-[#11080a] p-2 rounded-2xl border border-red-950/80">
        {[
          { id: 'home', label: 'HOME', icon: Home },
          { id: 'auction', label: 'LIVE AUCTION', icon: Gavel },
          { id: 'register', label: 'REGISTER', icon: UserPlus },
          { id: 'squads', label: 'SQUADS', icon: Users },
          { id: 'fixtures', label: 'FIXTURES', icon: Calendar },
          { id: 'standings', label: 'TABLE', icon: Shield },
          { id: 'stats', label: 'SCORERS & MVP', icon: Award },
          { id: 'wapreview', label: 'WA PREVIEW', icon: MessageSquare },
          ...(role === 'admin' ? [{ id: 'admin', label: 'ADMIN', icon: Lock }] : [])
        ].map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold tracking-wide transition ${
                isActive
                  ? 'bg-red-600 text-white shadow-lg shadow-red-600/30'
                  : 'text-zinc-400 hover:text-white hover:bg-red-950/40'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {tab.label}
            </button>
          );
        })}
      </nav>

      {/* TAB 0: HOME HUB (Matches Screenshot Interface) */}
      {activeTab === 'home' && (
        <div className="space-y-6">
          <div className="bg-gradient-to-br from-[#190a0e] via-[#12080b] to-[#1f0a0f] border border-red-900/50 rounded-2xl p-6 md:p-8 shadow-[0_0_40px_rgba(185,28,28,0.15)]">
            <div className="flex flex-col md:flex-row items-start gap-5">
              <div className="w-16 h-16 rounded-2xl bg-red-600/15 border border-red-500/40 flex items-center justify-center shrink-0">
                <Flame className="w-9 h-9 text-red-500" />
              </div>
              <div className="flex-1">
                <span className="inline-block px-3 py-1 rounded-full bg-red-950/80 border border-red-800/60 text-red-400 text-[11px] font-extrabold uppercase tracking-wider mb-3">
                  ESTD. 2018 - OFFICIAL COMMUNITY HUB
                </span>
                <h2 className="text-2xl md:text-4xl font-black text-white tracking-tight mb-3">
                  WELCOME TO BUTCHERS LIGA
                </h2>
                <p className="text-sm text-zinc-300 leading-relaxed max-w-3xl mb-6">
                  Butchers Liga (ESTD. 2018) is a competitive eFootball community built on passion, fair play, and thrilling auction-based tournaments. Every season brings top captains, intense live player bidding, {settings.match_format}v{settings.match_format} clan battles, and high-stakes knockouts to crown the ultimate Butchers Champion!
                </p>
                <div className="flex flex-wrap gap-3">
                  <button
                    onClick={() => setActiveTab('fixtures')}
                    className="flex items-center gap-2 bg-[#1e1014] hover:bg-red-950/60 text-white border border-red-900/60 px-5 py-2.5 rounded-xl text-xs font-extrabold uppercase tracking-wider transition"
                  >
                    <Calendar className="w-4 h-4 text-red-500" /> VIEW FIXTURES
                  </button>
                  <button
                    onClick={() => setActiveTab('auction')}
                    className="flex items-center gap-2 bg-red-600 hover:bg-red-500 text-white px-5 py-2.5 rounded-xl text-xs font-extrabold uppercase tracking-wider shadow-lg shadow-red-600/25 transition"
                  >
                    <Gavel className="w-4 h-4" /> ENTER LIVE AUCTION
                  </button>
                  <button
                    onClick={() => setActiveTab('register')}
                    className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white px-5 py-2.5 rounded-xl text-xs font-extrabold uppercase tracking-wider shadow-lg shadow-emerald-600/20 transition"
                  >
                    <UserPlus className="w-4 h-4" /> PLAYER REGISTRATION
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* 4 Live Counter Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-[#12090c] border border-red-950/80 rounded-2xl p-5">
              <p className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider mb-2">REGISTERED PLAYERS</p>
              <p className="text-3xl font-black text-amber-400">{players.length}</p>
            </div>
            <div className="bg-[#12090c] border border-red-950/80 rounded-2xl p-5">
              <p className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider mb-2">PARTICIPATING TEAMS</p>
              <p className="text-3xl font-black text-red-500">{teams.length}</p>
            </div>
            <div className="bg-[#12090c] border border-red-950/80 rounded-2xl p-5">
              <p className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider mb-2">SQUAD PLAYERS SIGNED</p>
              <p className="text-3xl font-black text-emerald-400">{signedPlayersCount}</p>
            </div>
            <div className="bg-[#12090c] border border-red-950/80 rounded-2xl p-5">
              <p className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider mb-2">MATCHES PLAYED</p>
              <p className="text-3xl font-black text-white">{completedMatchesCount}</p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 1: LIVE AUCTION */}
      {activeTab === 'auction' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-[#12090c] border border-red-900/50 rounded-2xl p-6">
            <div className="flex justify-between items-center mb-4">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-extrabold bg-red-600/20 text-red-400 border border-red-500/40">
                <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" /> LIVE AUCTION ROOM
              </span>
              <span className="text-xs text-zinc-400">Available Pool: {players.filter(p => p.status === 'registered').length} Players</span>
            </div>

            {auction.is_active && currentAuctionPlayer ? (
              <div className="bg-[#0b0507] border border-red-900/60 rounded-2xl p-6 text-center">
                <span className="inline-block px-3 py-1 bg-red-600/20 text-red-400 border border-red-500/30 rounded-lg text-xs font-extrabold mb-2">
                  POSITION: {currentAuctionPlayer.position}
                </span>
                <h2 className="text-3xl font-black text-white mb-1">{currentAuctionPlayer.full_name}</h2>
                <p className="text-sm text-zinc-400 mb-6">PES ID: <span className="text-amber-400 font-mono">{currentAuctionPlayer.pes_username}</span></p>

                <div className="grid grid-cols-2 gap-4 max-w-md mx-auto mb-6">
                  <div className="bg-[#140a0d] border border-red-950 p-4 rounded-xl">
                    <p className="text-xs text-zinc-400 uppercase">Current Bid</p>
                    <p className="text-3xl font-black text-red-500">{auction.current_bid}</p>
                  </div>
                  <div className="bg-[#140a0d] border border-red-950 p-4 rounded-xl">
                    <p className="text-xs text-zinc-400 uppercase">Highest Bidder</p>
                    <p className="text-lg font-bold text-amber-400 truncate mt-1">
                      {highestBidderTeam ? highestBidderTeam.name : 'No Bids Yet'}
                    </p>
                  </div>
                </div>

                {role === 'captain' && myTeamId && (
                  <button
                    onClick={() => placeBid(myTeamId)}
                    disabled={auction.highest_bidder_team_id === myTeamId}
                    className="w-full max-w-md py-4 rounded-xl font-black text-lg bg-red-600 hover:bg-red-500 disabled:bg-zinc-900 disabled:text-zinc-500 text-white transition shadow-lg shadow-red-600/25"
                  >
                    {auction.highest_bidder_team_id === myTeamId
                      ? 'YOU HOLD HIGHEST BID'
                      : `BID ${auction.highest_bidder_team_id ? auction.current_bid + (auction.current_bid < 1000 ? 100 : 200) : auction.current_bid} COINS`}
                  </button>
                )}

                {role === 'admin' && (
                  <div className="mt-6 pt-6 border-t border-red-950">
                    <p className="text-xs text-zinc-400 mb-3">Admin Quick Bid (On Behalf of Team):</p>
                    <div className="flex flex-wrap justify-center gap-2 mb-4">
                      {teams.map(t => (
                        <button
                          key={t.id}
                          onClick={() => placeBid(t.id)}
                          className="px-3 py-1.5 bg-[#1a0d11] hover:bg-red-950 rounded-lg text-xs font-bold border border-red-900/60"
                        >
                          + Bid {t.name}
                        </button>
                      ))}
                    </div>
                    <div className="flex justify-center gap-3">
                      <button onClick={markPlayerSold} className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 rounded-xl font-bold text-sm">
                        ✅ SOLD!
                      </button>
                      <button onClick={markPlayerUnsold} className="px-6 py-2.5 bg-red-700 hover:bg-red-600 rounded-xl font-bold text-sm">
                        ❌ UNSOLD
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-12 bg-[#0b0507] rounded-2xl border border-dashed border-red-950">
                <Gavel className="w-12 h-12 text-red-900 mx-auto mb-3" />
                <p className="text-zinc-400 font-medium">Waiting for Admin to call the next player...</p>
              </div>
            )}

            {role === 'admin' && (
              <div className="mt-6">
                <h3 className="text-sm font-bold text-zinc-300 mb-3">Call Next Player to Auction:</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
                  {players.filter(p => p.status === 'registered' || p.status === 'unsold').map(p => (
                    <div key={p.id} className="flex justify-between items-center bg-[#0b0507] border border-red-950 p-3 rounded-xl">
                      <div>
                        <p className="text-sm font-bold">{p.full_name} <span className="text-xs text-red-400">({p.position})</span></p>
                        <p className="text-xs text-zinc-500">{p.pes_username} {p.status === 'unsold' && '• [Unsold]'}</p>
                      </div>
                      <button onClick={() => callPlayerToAuction(p)} className="px-3 py-1.5 bg-red-600/20 text-red-400 hover:bg-red-600 hover:text-white rounded-lg text-xs font-bold transition">
                        Call
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="bg-[#12090c] border border-red-900/50 rounded-2xl p-5">
            <h3 className="text-base font-bold mb-4 flex items-center gap-2">
              <Shield className="w-4 h-4 text-red-500" /> Team Purse & Squad Slots
            </h3>
            <div className="space-y-3">
              {teams.map(team => {
                const count = players.filter(p => p.team_id === team.id).length;
                return (
                  <div key={team.id} className="bg-[#0b0507] border border-red-950 p-3.5 rounded-xl">
                    <div className="flex justify-between items-center mb-1">
                      <span className="font-bold text-sm">{team.name}</span>
                      <span className="text-xs font-mono bg-red-600/15 text-red-400 px-2 py-0.5 rounded border border-red-500/20">
                        {team.remaining_purse} coins
                      </span>
                    </div>
                    <div className="flex justify-between text-xs text-zinc-400">
                      <span>Capt: {team.captain_name}</span>
                      <span>Squad: {count}/{settings.max_squad_size}</span>
                    </div>
                  </div>
                );
              })}
              {teams.length === 0 && <p className="text-xs text-zinc-500">No teams added yet. Login as Admin to add teams.</p>}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PLAYER REGISTRATION */}
      {activeTab === 'register' && (
        <div className="max-w-lg mx-auto bg-[#12090c] border border-red-900/50 rounded-2xl p-6">
          <h2 className="text-xl font-black mb-1 uppercase">Player Registration</h2>
          <p className="text-xs text-zinc-400 mb-6">Enter your eFootball details to join the Butchers Liga Live Auction.</p>

          {!settings.registration_open ? (
            <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-xl text-red-300 text-sm">
              Player registration is currently closed by Admin.
            </div>
          ) : (
            <form onSubmit={handleRegisterPlayer} className="space-y-4">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Full Name *</label>
                <input required type="text" placeholder="e.g. Rahul K" value={regForm.full_name} onChange={e => setRegForm({ ...regForm, full_name: e.target.value })} className="w-full bg-[#0b0507] border border-red-950 rounded-xl px-4 py-2.5 text-sm" />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">eFootball / PES In-Game Username *</label>
                <input required type="text" placeholder="e.g. KING_MESSI_10" value={regForm.pes_username} onChange={e => setRegForm({ ...regForm, pes_username: e.target.value })} className="w-full bg-[#0b0507] border border-red-950 rounded-xl px-4 py-2.5 text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Preferred Position</label>
                  <select value={regForm.position} onChange={e => setRegForm({ ...regForm, position: e.target.value })} className="w-full bg-[#0b0507] border border-red-950 rounded-xl px-4 py-2.5 text-sm">
                    <option value="CF">CF / Forward</option>
                    <option value="AMF">AMF / Wing</option>
                    <option value="CMF">CMF / DMF</option>
                    <option value="CB">CB / Fullback</option>
                    <option value="GK">GK</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">WhatsApp Number</label>
                  <input type="text" placeholder="Optional" value={regForm.whatsapp_number} onChange={e => setRegForm({ ...regForm, whatsapp_number: e.target.value })} className="w-full bg-[#0b0507] border border-red-950 rounded-xl px-4 py-2.5 text-sm" />
                </div>
              </div>
              <button type="submit" className="w-full py-3 bg-red-600 hover:bg-red-500 text-white font-extrabold rounded-xl text-sm uppercase tracking-wider transition">
                Submit Registration
              </button>
              {regSuccess && (
                <div className="flex items-center gap-2 text-emerald-400 text-xs bg-emerald-500/10 p-3 rounded-xl border border-emerald-500/30">
                  <CheckCircle className="w-4 h-4" /> Registration successful! You are in the auction pool.
                </div>
              )}
            </form>
          )}
        </div>
      )}

      {/* TAB 3: SQUADS */}
      {activeTab === 'squads' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {teams.map(team => {
            const squad = players.filter(p => p.team_id === team.id);
            return (
              <div key={team.id} className="bg-[#12090c] border border-red-900/50 rounded-2xl p-5">
                <div className="flex justify-between items-start mb-4 pb-3 border-b border-red-950">
                  <div>
                    <h3 className="text-lg font-black text-white">{team.name}</h3>
                    <p className="text-xs text-zinc-400">Captain: {team.captain_name}</p>
                  </div>
                  <span className="text-xs bg-red-600/20 text-red-400 border border-red-500/30 px-2.5 py-1 rounded-lg font-bold">
                    {squad.length} / {settings.max_squad_size}
                  </span>
                </div>
                <div className="space-y-2">
                  {squad.map(p => (
                    <div key={p.id} className="flex justify-between items-center text-sm bg-[#0b0507] px-3 py-2 rounded-lg border border-red-950">
                      <span>{p.full_name} {p.is_captain && '👑'}</span>
                      <span className="text-xs text-amber-400 font-mono">{p.is_captain ? 'CAPT' : `${p.sold_price}`}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 4: FIXTURES */}
      {activeTab === 'fixtures' && (
        <div className="space-y-6">
          {matches.map(match => {
            const homeTeam = teams.find(t => t.id === match.home_team_id);
            const awayTeam = teams.find(t => t.id === match.away_team_id);
            const boards = subGames.filter(sg => sg.match_id === match.id);
            const homeSquad = players.filter(p => p.team_id === match.home_team_id);
            const awaySquad = players.filter(p => p.team_id === match.away_team_id);

            return (
              <div key={match.id} className="bg-[#12090c] border border-red-900/50 rounded-2xl p-5">
                <div className="flex flex-wrap justify-between items-center gap-2 mb-4 pb-3 border-b border-red-950">
                  <span className="text-xs font-extrabold uppercase text-red-500">Match #{match.match_number} • {match.round_name}</span>
                  <div className="flex items-center gap-2">
                    <span className={`text-xs px-2.5 py-1 rounded-full font-bold ${match.status === 'completed' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-red-600/20 text-red-400'}`}>
                      {match.status.toUpperCase()}
                    </span>
                    {role === 'admin' && (
                      <select
                        value={match.status}
                        onChange={async e => {
                          await supabase.from('matches').update({ status: e.target.value }).eq('id', match.id);
                        }}
                        className="bg-[#0b0507] border border-red-900/60 text-xs rounded-lg px-2 py-1"
                      >
                        <option value="lineup_open">Lineup Open</option>
                        <option value="live">Live</option>
                        <option value="completed">Completed</option>
                      </select>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-3 items-center text-center mb-6">
                  <div>
                    <h3 className="text-lg md:text-xl font-black">{homeTeam?.name || 'Home'}</h3>
                    <p className="text-xs text-zinc-400">Goals: {match.home_total_goals}</p>
                  </div>
                  <div className="bg-[#0b0507] border border-red-900/50 py-3 px-4 rounded-2xl">
                    <p className="text-2xl md:text-3xl font-black text-red-500">
                      {match.home_boards_won} - {match.away_boards_won}
                    </p>
                    <p className="text-[10px] text-zinc-500 uppercase">Boards Won ({settings.match_format}v{settings.match_format})</p>
                  </div>
                  <div>
                    <h3 className="text-lg md:text-xl font-black">{awayTeam?.name || 'Away'}</h3>
                    <p className="text-xs text-zinc-400">Goals: {match.away_total_goals}</p>
                  </div>
                </div>

                <div className="space-y-2">
                  {boards.map(board => {
                    const hPlayer = players.find(p => p.id === board.home_player_id);
                    const aPlayer = players.find(p => p.id === board.away_player_id);
                    const canEditHome = role === 'admin' || (role === 'captain' && myTeamId === match.home_team_id && match.status !== 'completed');
                    const canEditAway = role === 'admin' || (role === 'captain' && myTeamId === match.away_team_id && match.status !== 'completed');

                    return (
                      <div key={board.id} className="grid grid-cols-12 items-center gap-2 bg-[#0b0507] p-3 rounded-xl border border-red-950 text-xs">
                        <div className="col-span-2 font-bold text-zinc-400">Board {board.board_number}</div>
                        <div className="col-span-4">
                          {canEditHome ? (
                            <select value={board.home_player_id || ''} onChange={e => assignBoardPlayer(board.id, 'home', e.target.value)} className="w-full bg-[#160b0e] border border-red-900/60 rounded-lg px-2 py-1.5">
                              <option value="">-- Starting --</option>
                              {homeSquad.map(p => <option key={p.id} value={p.id}>{p.full_name}</option>)}
                            </select>
                          ) : (
                            <span className="font-semibold">{hPlayer ? hPlayer.full_name : 'TBD'}</span>
                          )}
                        </div>
                        <div className="col-span-2 flex items-center justify-center gap-1">
                          {role === 'admin' ? (
                            <>
                              <input type="number" min="0" value={board.home_goals} onChange={e => updateSubGameScore(board, e.target.value, board.away_goals)} className="w-10 text-center bg-[#160b0e] border border-red-900/60 rounded py-1 font-bold" />
                              <span>-</span>
                              <input type="number" min="0" value={board.away_goals} onChange={e => updateSubGameScore(board, board.home_goals, e.target.value)} className="w-10 text-center bg-[#160b0e] border border-red-900/60 rounded py-1 font-bold" />
                            </>
                          ) : (
                            <span className="font-black text-sm text-red-500">{board.home_goals} - {board.away_goals}</span>
                          )}
                        </div>
                        <div className="col-span-4 text-right">
                          {canEditAway ? (
                            <select value={board.away_player_id || ''} onChange={e => assignBoardPlayer(board.id, 'away', e.target.value)} className="w-full bg-[#160b0e] border border-red-900/60 rounded-lg px-2 py-1.5">
                              <option value="">-- Starting --</option>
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

                {role === 'admin' && (
                  <div className="mt-4 pt-3 border-t border-red-950 flex items-center justify-end gap-2 text-xs">
                    <span className="text-zinc-400">Match MVP:</span>
                    <select
                      value={match.mvp_player_id || ''}
                      onChange={async e => {
                        await supabase.from('matches').update({ mvp_player_id: e.target.value || null }).eq('id', match.id);
                      }}
                      className="bg-[#0b0507] border border-red-900/60 rounded-lg px-3 py-1.5"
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
          {matches.length === 0 && <p className="text-center text-zinc-500 py-10">No fixtures scheduled yet.</p>}
        </div>
      )}

      {/* TAB 5: POINTS TABLE */}
      {activeTab === 'standings' && (
        <div className="bg-[#12090c] border border-red-900/50 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#0b0507] text-zinc-400 text-xs uppercase border-b border-red-950">
                <tr>
                  <th className="px-4 py-3.5">#</th>
                  <th className="px-4 py-3.5">Team</th>
                  <th className="px-4 py-3.5 text-center">P</th>
                  <th className="px-4 py-3.5 text-center">W</th>
                  <th className="px-4 py-3.5 text-center">D</th>
                  <th className="px-4 py-3.5 text-center">L</th>
                  <th className="px-4 py-3.5 text-center">GF</th>
                  <th className="px-4 py-3.5 text-center">GA</th>
                  <th className="px-4 py-3.5 text-center">GD</th>
                  <th className="px-4 py-3.5 text-center text-red-500">PTS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-red-950/60">
                {pointsTable.map((t, idx) => (
                  <tr key={t.id} className="hover:bg-red-950/20">
                    <td className="px-4 py-3.5 font-bold text-zinc-400">{idx + 1}</td>
                    <td className="px-4 py-3.5 font-extrabold text-white">{t.name}</td>
                    <td className="px-4 py-3.5 text-center">{t.p}</td>
                    <td className="px-4 py-3.5 text-center text-emerald-400">{t.w}</td>
                    <td className="px-4 py-3.5 text-center">{t.d}</td>
                    <td className="px-4 py-3.5 text-center text-red-400">{t.l}</td>
                    <td className="px-4 py-3.5 text-center">{t.gf}</td>
                    <td className="px-4 py-3.5 text-center">{t.ga}</td>
                    <td className="px-4 py-3.5 text-center">{t.gd > 0 ? `+${t.gd}` : t.gd}</td>
                    <td className="px-4 py-3.5 text-center font-black text-red-500 text-base">{t.pts}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 6: SCORERS & MVP */}
      {activeTab === 'stats' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-[#12090c] border border-red-900/50 rounded-2xl p-5">
            <h3 className="text-lg font-black mb-4 text-amber-400">⚽ GOLDEN BOOT (TOP SCORERS)</h3>
            <div className="space-y-2">
              {topScorers.map((p, idx) => (
                <div key={p.id} className="flex justify-between items-center bg-[#0b0507] p-3 rounded-xl border border-red-950">
                  <div>
                    <span className="font-bold text-zinc-500 mr-2">#{idx + 1}</span>
                    <span className="font-bold text-white">{p.full_name}</span>
                    <span className="text-xs text-zinc-500 ml-2">({teams.find(t => t.id === p.team_id)?.name})</span>
                  </div>
                  <span className="px-3 py-1 bg-amber-500/15 text-amber-400 font-black rounded-lg text-sm">{p.goals} Goals</span>
                </div>
              ))}
              {topScorers.length === 0 && <p className="text-xs text-zinc-500">Goals appear once matches are marked Completed.</p>}
            </div>
          </div>

          <div className="bg-[#12090c] border border-red-900/50 rounded-2xl p-5">
            <h3 className="text-lg font-black mb-4 text-red-500">🏆 TOURNAMENT MVP</h3>
            <div className="space-y-2">
              {mvpList.map((p, idx) => (
                <div key={p.id} className="flex justify-between items-center bg-[#0b0507] p-3 rounded-xl border border-red-950">
                  <div>
                    <span className="font-bold text-zinc-500 mr-2">#{idx + 1}</span>
                    <span className="font-bold text-white">{p.full_name}</span>
                    <p className="text-[11px] text-zinc-400 ml-6">Wins: {p.wins} • Goals: {p.goals} • MOTM: {p.mvpAwards}</p>
                  </div>
                  <span className="px-3 py-1 bg-red-600/20 text-red-400 font-black rounded-lg text-sm">{p.mvpScore} Pts</span>
                </div>
              ))}
              {mvpList.length === 0 && <p className="text-xs text-zinc-500">MVP rankings update automatically after completed matches.</p>}
            </div>
          </div>
        </div>
      )}

      {/* TAB 7: WA PREVIEW (Shareable WhatsApp Text Generator) */}
      {activeTab === 'wapreview' && (
        <div className="max-w-xl mx-auto bg-[#12090c] border border-red-900/50 rounded-2xl p-6">
          <h2 className="text-lg font-black uppercase mb-2">📲 WhatsApp Group Share Preview</h2>
          <p className="text-xs text-zinc-400 mb-4">Copy formatted standings, results, or top scorers directly for your WhatsApp group.</p>
          <div className="flex gap-2 mb-4">
            {[
              { id: 'standings', label: 'Points Table' },
              { id: 'results', label: 'Match Results' },
              { id: 'scorers', label: 'Top Scorers' }
            ].map(item => (
              <button
                key={item.id}
                onClick={() => setWaType(item.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${waType === item.id ? 'bg-red-600 text-white border-red-500' : 'bg-[#0b0507] text-zinc-400 border-red-950'}`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <pre className="bg-[#0b0507] border border-red-950 rounded-xl p-4 text-xs text-zinc-200 whitespace-pre-wrap font-mono mb-4">
            {generateWhatsAppText()}
          </pre>
          <button
            onClick={() => {
              navigator.clipboard.writeText(generateWhatsAppText());
              setCopiedWa(true);
              setTimeout(() => setCopiedWa(false), 2500);
            }}
            className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold rounded-xl text-xs uppercase flex items-center justify-center gap-2"
          >
            <Copy className="w-4 h-4" /> {copiedWa ? 'COPIED TO CLIPBOARD!' : 'COPY FOR WHATSAPP'}
          </button>
        </div>
      )}

      {/* TAB 8: LOGIN */}
      {activeTab === 'login' && (
        <div className="max-w-md mx-auto bg-[#12090c] border border-red-900/50 rounded-2xl p-6">
          <h2 className="text-xl font-black uppercase mb-4">Switch Role (Admin / Captain)</h2>
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setSelectedLoginType('admin')} className={`py-2.5 rounded-xl text-xs font-extrabold uppercase border ${selectedLoginType === 'admin' ? 'bg-red-600 text-white border-red-500' : 'bg-[#0b0507] text-zinc-400 border-red-950'}`}>
                Admin
              </button>
              <button type="button" onClick={() => setSelectedLoginType('captain')} className={`py-2.5 rounded-xl text-xs font-extrabold uppercase border ${selectedLoginType === 'captain' ? 'bg-red-600 text-white border-red-500' : 'bg-[#0b0507] text-zinc-400 border-red-950'}`}>
                Team Captain
              </button>
            </div>

            {selectedLoginType === 'captain' && (
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Select Your Team</label>
                <select required value={selectedCaptainTeam} onChange={e => setSelectedCaptainTeam(e.target.value)} className="w-full bg-[#0b0507] border border-red-950 rounded-xl px-4 py-2.5 text-sm">
                  <option value="">-- Choose Team --</option>
                  {teams.map(t => <option key={t.id} value={t.id}>{t.name} ({t.captain_name})</option>)}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs text-zinc-400 mb-1">Enter 4-Digit PIN (Default Admin PIN: 1234)</label>
              <input required type="password" placeholder="****" value={pinInput} onChange={e => setPinInput(e.target.value)} className="w-full bg-[#0b0507] border border-red-950 rounded-xl px-4 py-2.5 text-sm" />
            </div>

            <button type="submit" className="w-full py-3 bg-red-600 hover:bg-red-500 text-white font-extrabold rounded-xl text-xs uppercase tracking-wider">
              Login
            </button>
          </form>
        </div>
      )}

      {/* TAB 9: ADMIN CONTROL */}
      {activeTab === 'admin' && role === 'admin' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-[#12090c] border border-red-900/50 rounded-2xl p-5">
            <h3 className="text-base font-black uppercase mb-4">⚙️ Tournament Format (5v5 / 6v6)</h3>
            <div className="space-y-3 text-sm">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Tournament Name</label>
                <input type="text" value={settings.tournament_name} onChange={e => setSettings({ ...settings, tournament_name: e.target.value })} className="w-full bg-[#0b0507] border border-red-950 rounded-xl px-3 py-2" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Match Format</label>
                  <select value={settings.match_format} onChange={e => setSettings({ ...settings, match_format: Number(e.target.value) })} className="w-full bg-[#0b0507] border border-red-950 rounded-xl px-3 py-2">
                    <option value={5}>5 vs 5 (5 Lineup)</option>
                    <option value={6}>6 vs 6 (6 Lineup)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Max Squad Size</label>
                  <input type="number" value={settings.max_squad_size} onChange={e => setSettings({ ...settings, max_squad_size: Number(e.target.value) })} className="w-full bg-[#0b0507] border border-red-950 rounded-xl px-3 py-2" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Admin PIN</label>
                  <input type="text" value={settings.admin_pin} onChange={e => setSettings({ ...settings, admin_pin: e.target.value })} className="w-full bg-[#0b0507] border border-red-950 rounded-xl px-3 py-2" />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Registration</label>
                  <select value={settings.registration_open ? 'open' : 'closed'} onChange={e => setSettings({ ...settings, registration_open: e.target.value === 'open' })} className="w-full bg-[#0b0507] border border-red-950 rounded-xl px-3 py-2">
                    <option value="open">Open</option>
                    <option value="closed">Closed</option>
                  </select>
                </div>
              </div>
              <button
                onClick={async () => {
                  await supabase.from('tournament_settings').update({
                    tournament_name: settings.tournament_name,
                    match_format: settings.match_format,
                    max_squad_size: settings.max_squad_size,
                    admin_pin: settings.admin_pin,
                    registration_open: settings.registration_open
                  }).eq('id', 1);
                  alert('Settings Saved!');
                }}
                className="w-full py-2.5 bg-red-600 hover:bg-red-500 text-white font-extrabold rounded-xl text-xs uppercase"
              >
                Save Settings
              </button>
            </div>
          </div>

          <div className="bg-[#12090c] border border-red-900/50 rounded-2xl p-5">
            <h3 className="text-base font-black uppercase mb-4">➕ Add Team & Captain</h3>
            <form onSubmit={handleAddTeam} className="space-y-3 text-sm">
              <input required type="text" placeholder="Team Name (e.g. MANCHESTER UNITED)" value={teamForm.name} onChange={e => setTeamForm({ ...teamForm, name: e.target.value })} className="w-full bg-[#0b0507] border border-red-950 rounded-xl px-3 py-2" />
              <input required type="text" placeholder="Captain Name (Auto-added to squad)" value={teamForm.captain_name} onChange={e => setTeamForm({ ...teamForm, captain_name: e.target.value })} className="w-full bg-[#0b0507] border border-red-950 rounded-xl px-3 py-2" />
              <div className="grid grid-cols-2 gap-3">
                <input required type="text" placeholder="Captain 4-Digit PIN" value={teamForm.captain_pin} onChange={e => setTeamForm({ ...teamForm, captain_pin: e.target.value })} className="w-full bg-[#0b0507] border border-red-950 rounded-xl px-3 py-2" />
                <input required type="number" placeholder="Purse (10000)" value={teamForm.total_purse} onChange={e => setTeamForm({ ...teamForm, total_purse: e.target.value })} className="w-full bg-[#0b0507] border border-red-950 rounded-xl px-3 py-2" />
              </div>
              <button type="submit" className="w-full py-2.5 bg-red-600 hover:bg-red-500 text-white font-extrabold rounded-xl text-xs uppercase">
                Create Team & Captain
              </button>
            </form>
          </div>

          <div className="bg-[#12090c] border border-red-900/50 rounded-2xl p-5 md:col-span-2">
            <h3 className="text-base font-black uppercase mb-4">📅 Schedule New Match Fixture</h3>
            <form onSubmit={handleCreateMatch} className="grid grid-cols-1 md:grid-cols-5 gap-3 text-sm">
              <input type="number" placeholder="Match #" value={matchForm.match_number} onChange={e => setMatchForm({ ...matchForm, match_number: e.target.value })} className="bg-[#0b0507] border border-red-950 rounded-xl px-3 py-2" />
              <input type="text" placeholder="Round (Group Stage)" value={matchForm.round_name} onChange={e => setMatchForm({ ...matchForm, round_name: e.target.value })} className="bg-[#0b0507] border border-red-950 rounded-xl px-3 py-2" />
              <select required value={matchForm.home_team_id} onChange={e => setMatchForm({ ...matchForm, home_team_id: e.target.value })} className="bg-[#0b0507] border border-red-950 rounded-xl px-3 py-2">
                <option value="">-- Home Team --</option>
                {teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              <select required value={matchForm.away_team_id} onChange={e => setMatchForm({ ...matchForm, away_team_id: e.target.value })} className="bg-[#0b0507] border border-red-950 rounded-xl px-3 py-2">
                <option value="">-- Away Team --</option>
                {teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              <button type="submit" className="bg-red-600 hover:bg-red-500 text-white font-extrabold rounded-xl py-2 text-xs uppercase">
                Add Match
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="text-center text-[11px] text-zinc-500 mt-10 pt-4 border-t border-red-950/60">
        © 2018–2026 <span className="text-zinc-300 font-bold">BUTCHERS LIGA</span> • ESTD. 2018 • All rights reserved.
      </footer>
    </div>
  );
}
