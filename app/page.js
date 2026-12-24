'use client';
import React, { useState, useEffect, useRef } from 'react';
import { supabase } from '../lib/supabase';
import {
  Trophy, Users, Gavel, Calendar, Award, Shield, UserPlus,
  CheckCircle, Lock, Home, MessageSquare, Copy, ExternalLink, Flame,
  Volume2, VolumeX, Timer, Download
} from 'lucide-react';

export default function ButchersLigaApp() {
  const [activeTab, setActiveTab] = useState('home');
  const [settings, setSettings] = useState({
    tournament_name: 'BUTCHERS LIGA',
    match_format: 5,
    max_subs: 2,
    max_squad_size: 8,
    admin_pin: '1234',
    registration_open: true,
    whatsapp_link: 'https://chat.whatsapp.com/'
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

  // Audio & Timer States
  const [soundOn, setSoundOn] = useState(true);
  const [timeLeft, setTimeLeft] = useState(15);
  const timerRef = useRef(null);

  // Auth states
  const [role, setRole] = useState('public');
  const [myTeamId, setMyTeamId] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [selectedLoginType, setSelectedLoginType] = useState('admin');
  const [selectedCaptainTeam, setSelectedCaptainTeam] = useState('');
  // Refresh cheythaalum logout aakaathirikkaan
  useEffect(() => {
    const savedRole = localStorage.getItem('butchers_role');
    const savedTeamId = localStorage.getItem('butchers_team_id');
    if (savedRole) setRole(savedRole);
    if (savedTeamId) setMyTeamId(savedTeamId);
  }, []);

  // Forms
 const [regForm, setRegForm] = useState({
    full_name: '',
    pes_username: '',
    whatsapp_number: '',
    position: 'CF',
    photo_url: '',
    highest_division: 'Div 1',
    highest_ranking: ''
  });
  const [regSuccess, setRegSuccess] = useState(false);
  const [teamForm, setTeamForm] = useState({ name: '', captain_name: '', captain_pin: '', total_purse: 10000, logo_url: '' });
  const [matchForm, setMatchForm] = useState({ match_number: 1, round_name: 'Group Stage', home_team_id: '', away_team_id: '' });
  const [waType, setWaType] = useState('standings');
  const [copiedWa, setCopiedWa] = useState(false);
  const [editingPlayer, setEditingPlayer] = useState(null);
  const [scoringMatch, setScoringMatch] = useState(null);
  const [matchScoreForm, setMatchScoreForm] = useState({
    home_boards_won: 0,
    away_boards_won: 0,
    mvp_player_id: '',
    goal_events: []
  });
  const [selectedPool, setSelectedPool] = useState('Pool A');
  const [customPools, setCustomPools] = useState([]);
  const [onlineTeams, setOnlineTeams] = useState([]);

  // Synthesized Esports Sound Effects (No external MP3 needed)
  const playSound = (type) => {
    if (!soundOn || typeof window === 'undefined') return;
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      if (type === 'bid') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(520, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.12);
        gain.gain.setValueAtTime(0.15, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.15);
        osc.start();
        osc.stop(ctx.currentTime + 0.15);
      } else if (type === 'sold') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(300, ctx.currentTime);
        osc.frequency.setValueAtTime(450, ctx.currentTime + 0.1);
        osc.frequency.setValueAtTime(600, ctx.currentTime + 0.2);
        gain.gain.setValueAtTime(0.25, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.45);
        osc.start();
        osc.stop(ctx.currentTime + 0.45);
      }
    } catch (e) {}
  };

// Direct Image Upload & Auto-Compress (Phone/PC -> Base64)
  const handleImageUpload = (e, callback) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxSize = 250;
        let width = img.width;
        let height = img.height;
        if (width > height) {
          if (width > maxSize) { height = Math.round((height * maxSize) / width); width = maxSize; }
        } else {
          if (height > maxSize) { width = Math.round((width * maxSize) / height); height = maxSize; }
        }
        canvas.width = width;
        canvas.height = height;
        canvas.getContext('2d').drawImage(img, 0, 0, width, height);
        callback(canvas.toDataURL('image/webp', 0.8));
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  };

  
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

  // Reset 15s countdown timer on every new bid or active auction player
  useEffect(() => {
    if (auction.is_active) {
      setTimeLeft(15);
      if (timerRef.current) clearInterval(timerRef.current);
      timerRef.current = setInterval(() => {
        setTimeLeft(prev => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [auction.is_active, auction.current_bid, auction.current_player_id]);

// Live Online Captain Status (Supabase Presence)
  useEffect(() => {
    if (!supabase) return;
    const channel = supabase.channel('online-captains', {
      config: { presence: { key: role === 'captain' && myTeamId ? myTeamId : 'guest-' + Math.random() } }
    });

    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        const activeIds = Object.keys(state).filter(k => !k.startsWith('guest-'));
        setOnlineTeams(activeIds);
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED' && role === 'captain' && myTeamId) {
          await channel.track({ online_at: new Date().toISOString() });
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [role, myTeamId]);
  
  // Auth Handler
  const handleLogin = (e) => {
    e.preventDefault();
    if (selectedLoginType === 'admin') {
      if (pinInput === settings.admin_pin) {
        setRole('admin');
        localStorage.setItem('butchers_role', 'admin');
        setPinInput('');
        setActiveTab('admin');
      } else alert('Wrong Admin PIN!');
    } else {
      const team = teams.find(t => t.id === selectedCaptainTeam);
      if (team && pinInput === team.captain_pin) {
        setRole('captain');
       localStorage.setItem('butchers_role', 'captain');
localStorage.setItem('butchers_team_id', team.id);
        setMyTeamId(team.id);
        setPinInput('');
        setActiveTab('auction');
      } else alert('Wrong Captain PIN!');
    }
  };
  

  // Player Registration
  const handleRegisterPlayer = async (e) => {
    e.preventDefault();
    if (!regForm.full_name || !regForm.whatsapp_number) return;
    await supabase.from('players').insert([{ ...regForm, highest_ranking: Number(regForm.highest_ranking) || 0, base_price: 200, status: 'registered' }]);
    setRegForm({ full_name: '', pes_username: '', whatsapp_number: '', position: 'CF', photo_url: '', highest_division: 'Div 1', highest_ranking: '' });
    setRegSuccess(true);
    setTimeout(() => setRegSuccess(false), 4000);
  };
  
const handleSaveEditPlayer = async (e) => {
    e.preventDefault();
    if (!editingPlayer) return;
    await supabase
      .from('players')
      .update({
        full_name: editingPlayer.full_name,
        whatsapp_number: editingPlayer.whatsapp_number,
        highest_division: editingPlayer.highest_division,
        highest_ranking: Number(editingPlayer.highest_ranking) || 0,
        pool: editingPlayer.pool || 'Pool A'
      })
      .eq('id', editingPlayer.id);
    setEditingPlayer(null);
  };

const handleSaveMatchResult = async (e) => {
    e.preventDefault();
    if (!scoringMatch) return;
    await supabase
      .from('matches')
      .update({
        home_boards_won: Number(matchScoreForm.home_boards_won) || 0,
        away_boards_won: Number(matchScoreForm.away_boards_won) || 0,
        status: 'completed',
        mvp_player_id: matchScoreForm.mvp_player_id || null,
        goal_events: matchScoreForm.goal_events.filter(g => g.player_id && Number(g.goals) > 0)
      })
      .eq('id', scoringMatch.id);
    setScoringMatch(null);
  };

  const handleDeleteMatch = async (matchId) => {
    if (!confirm('Delete this match?')) return;
    await supabase.from('matches').delete().eq('id', matchId);
  };

const handleGenerateDoubleLegFixtures = async () => {
    if (teams.length < 2) {
      alert('At least 2 teams are needed to generate fixtures.');
      return;
    }
    if (!confirm(`Generate Double Leg (Home & Away) fixtures for ${teams.length} teams?`)) return;

    const newMatches = [];
    let matchNo = matches.length + 1;

    // Leg 1 (Home vs Away)
    for (let i = 0; i < teams.length; i++) {
      for (let j = i + 1; j < teams.length; j++) {
        newMatches.push({
          match_number: matchNo++,
          round_name: 'Leg 1',
          home_team_id: teams[i].id,
          away_team_id: teams[j].id,
          status: 'lineup_open',
          home_boards_won: 0,
          away_boards_won: 0
        });
      }
    }

    // Leg 2 (Away vs Home)
    for (let i = 0; i < teams.length; i++) {
      for (let j = i + 1; j < teams.length; j++) {
        newMatches.push({
          match_number: matchNo++,
          round_name: 'Leg 2',
          home_team_id: teams[j].id,
          away_team_id: teams[i].id,
          status: 'lineup_open',
          home_boards_won: 0,
          away_boards_won: 0
        });
      }
    }

    const { error } = await supabase.from('matches').insert(newMatches);
    if (error) {
      alert('Error generating fixtures: ' + error.message);
    } else {
      alert(`${newMatches.length} Double Leg fixtures generated!`);
    }
  };

const handleClearAllMatches = async () => {
    if (!confirm('Clear ALL fixtures? This cannot be undone.')) return;
    await supabase.from('matches').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  };

  const handleResetKOs = async () => {
    if (!confirm('Reset Semi-Finals and Grand Final matches?')) return;
    await supabase.from('matches').delete().in('round_name', ['Semi-Final 1', 'Semi-Final 2', 'Grand Final', 'Semi-Finals']);
  };

  const handleCopyWAFixtures = () => {
    const lines = matches.map(m => {
      const h = teams.find(t => t.id === m.home_team_id)?.name || 'Home';
      const a = teams.find(t => t.id === m.away_team_id)?.name || 'Away';
      const score = m.status === 'completed' ? `${m.home_boards_won} - ${m.away_boards_won}` : 'vs';
      return `Match #${m.match_number} (${m.round_name}): ${h} ${score} ${a}`;
    });
    navigator.clipboard.writeText(`*BUTCHERS LIGA FIXTURES*\n\n` + lines.join('\n'));
    alert('Fixtures copied for WhatsApp!');
  };
  
  // Add Team
  const handleAddTeam = async (e) => {
    e.preventDefault();
    if (!teamForm.name || !teamForm.captain_name || !teamForm.captain_pin) return;
   const { data: newTeam, error } = await supabase.from('teams').insert([{
      name: teamForm.name,
      captain_name: teamForm.captain_name,
      captain_pin: teamForm.captain_pin,
      total_purse: Number(teamForm.total_purse),
      remaining_purse: Number(teamForm.total_purse),
      logo_url: teamForm.logo_url || null
    }]).select().single();

    if (error) {
      alert('Error: ' + error.message);
      return;
    }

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
    setTeamForm({ name: '', captain_name: '', captain_pin: '', total_purse: 10000, logo_url: '' });
  };

// Delete Team (Admin only)
  const handleDeleteTeam = async (teamId, teamName) => {
    if (!confirm(`"${teamName}" team delete cheyyano? Athile players auction pool-ilekk thirichu pokum.`)) return;
    // Captain-ne delete cheyyaam, baakki players-ne registered aakkam
    await supabase.from('players').delete().eq('team_id', teamId).eq('is_captain', true);
    await supabase.from('players').update({ team_id: null, status: 'registered', sold_price: 0 }).eq('team_id', teamId);
    const { error } = await supabase.from('teams').delete().eq('id', teamId);
    if (error) {
      alert('Delete Error: ' + error.message);
    } else {
      fetchAllData();
    }
  };

  // Delete Player (Admin only)
  const handleDeletePlayer = async (player) => {
    if (!confirm(`"${player.full_name}" player-ne delete cheyyano?`)) return;
    // Sold player aanel purse thirichu kodukkaam
    if (player.status === 'sold' && player.team_id && player.sold_price > 0) {
      const team = teams.find(t => t.id === player.team_id);
      if (team) {
        await supabase.from('teams').update({
          remaining_purse: Number(team.remaining_purse) + Number(player.sold_price)
        }).eq('id', team.id);
      }
    }
    const { error } = await supabase.from('players').delete().eq('id', player.id);
    if (error) {
      alert('Delete Error: ' + error.message);
    } else {
      fetchAllData();
    }
  };

// Available Pools list
  const allPools = Array.from(new Set([
    ...players.filter(p => !p.is_captain).map(p => p.pool || 'Pool A'),
    ...customPools
  ])).sort();

  // Auto Split Registered Players into Pools based on Squad Size
  const [poolCount, setPoolCount] = useState(2);
  const [sortMethod, setSortMethod] = useState('rank_asc');
const handleToggleRegistration = async () => {
    const newVal = !(settings.registration_open ?? true);
    const { error } = await supabase
      .from('tournament_settings')
      .update({ registration_open: newVal })
      .eq('id', settings.id);

    if (!error) {
      fetchAllData();
      alert(newVal ? 'Registration OPEN aayi!' : 'Registration CLOSED aayi!');
    }
  };
  
  const handleAutoSplitPools = async () => {
    const poolPlayers = players.filter(p => !p.is_captain);
    if (poolPlayers.length === 0) return alert('Split cheyyaan players aarum illa!');

    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
    const poolNames = Array.from({ length: Number(poolCount) }, (_, i) => `Pool ${letters[i] || i + 1}`);

    const divOrder = { 'Div 1': 1, 'Div 2': 2, 'Div 3': 3, 'Div 4': 4, 'Div 5+': 5 };

    // Sort: cheriya rank number = best rank (rank 0 / empty ullavare last-il idum)
    const sorted = [...poolPlayers].sort((a, b) => {
      const rankA = Number(a.highest_ranking) > 0 ? Number(a.highest_ranking) : 9999999;
      const rankB = Number(b.highest_ranking) > 0 ? Number(b.highest_ranking) : 9999999;
      if (sortMethod === 'div_rank') {
        const dDiff = (divOrder[a.highest_division] || 9) - (divOrder[b.highest_division] || 9);
        return dDiff !== 0 ? dDiff : rankA - rankB;
      }
      return rankA - rankB;
    });

    if (!confirm(`${poolNames.length} Pools (${poolNames[0]} - ${poolNames[poolNames.length - 1]}) aayi ${sorted.length} players-ne split cheyyano?`)) return;

    const perPool = Math.ceil(sorted.length / poolNames.length);

    for (let i = 0; i < sorted.length; i++) {
      let assignedPool = 'Pool A';
      if (sortMethod === 'snake') {
        const row = Math.floor(i / poolNames.length);
        const col = i % poolNames.length;
        assignedPool = row % 2 === 0 ? poolNames[col] : poolNames[poolNames.length - 1 - col];
      } else {
        assignedPool = poolNames[Math.min(Math.floor(i / perPool), poolNames.length - 1)];
      }
      await supabase.from('players').update({ pool: assignedPool }).eq('id', sorted[i].id);
    }

    setCustomPools(poolNames);
    setSelectedPool(poolNames[0]);
    fetchAllData();
    alert(`${sorted.length} Players ${poolNames.length} Pools-il krithyamaayi split aayi!`);
  };

const handleResetAuction = async () => {
    const ok = window.confirm(
      'FULL AUCTION RESET? Ella sold/unsold players-um veendum registered aakum, teams purse 10000 aakum, bid history clear aakum. Continue cheyyano?'
    );
    if (!ok) return;

    // 1. Players reset (captains ozhiyake)
    await supabase
      .from('players')
      .update({ status: 'registered', team_id: null, sold_price: 0 })
      .eq('is_captain', false);

    // 2. Teams purse reset
    await supabase
      .from('teams')
      .update({ remaining_purse: 10000 })
      .neq('id', '00000000-0000-0000-0000-000000000000');

    // 3. Bid history clear
    await supabase
      .from('bid_history')
      .delete()
      .neq('id', '00000000-0000-0000-0000-000000000000');

    // 4. Current auction state clear
    await supabase
      .from('auction_state')
      .update({
        is_active: false,
        current_player_id: null,
        current_bid: 0,
        highest_bidder_team_id: null,
      })
      .eq('id', 1);

    await fetchAllData();
    alert('Auction full reset aayi! Ini fresh aayi re-auction thudangaam.');
  };
  
  // Manual Add Pool
  const handleAddPool = () => {
    const name = prompt('Puthiya Pool Name (eg: Pool H):');
    if (!name || !name.trim()) return;
    if (!allPools.includes(name.trim())) {
      setCustomPools(prev => [...prev, name.trim()]);
    }
    setSelectedPool(name.trim());
  };

  // Delete Pool (moves players back to Pool A)
  const handleDeletePool = async (poolName) => {
    if (poolName === 'Pool A') return alert('Pool A delete cheyyaan pattilla.');
    if (!confirm(`"${poolName}" delete cheyyano? Athile players Pool A-ilekk maarum.`)) return;
    await supabase.from('players').update({ pool: 'Pool A' }).eq('pool', poolName);
    setCustomPools(prev => prev.filter(p => p !== poolName));
    setSelectedPool('Pool A');
    fetchAllData();
  };

  // Direct Assign Last Player to Missing Captain
  const handleAssignPlayerDirect = async (player, team) => {
    if (!confirm(`"${player.full_name}"-ne "${team.name}" team-ilek direct aayi assign cheyyano?`)) return;
    const price = Number(player.base_price || 200);
    await supabase.from('players').update({
      team_id: team.id,
      status: 'sold',
      sold_price: price
    }).eq('id', player.id);

    await supabase.from('teams').update({
      remaining_purse: Math.max(0, Number(team.remaining_purse) - price)
    }).eq('id', team.id);

    fetchAllData();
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
    playSound('bid');
  };

  const placeBid = async (teamId) => {
    const team = teams.find(t => t.id === teamId);
    const teamPlayersCount = players.filter(p => p.team_id === teamId).length;
    if (teamPlayersCount >= settings.max_squad_size) {
      alert(`Squad Full! Maximum ${settings.max_squad_size} players allowed.`);
      return;
    }
    const currentPoolPlayer = players.find(p => p.id === auction.current_player_id);
    if (currentPoolPlayer && players.some(p => !p.is_captain && p.team_id === teamId && p.status === 'sold' && p.pool === currentPoolPlayer.pool)) {
      alert(`Ee team ${currentPoolPlayer.pool}-il ninnu oru player-ne kazhinju! Oru pool-il oru player maathrame pattoo.`);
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
    playSound('bid');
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
    playSound('sold');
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

  // Match & Custom Lineups (Uses settings.match_format)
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
      const count = Math.max(1, Number(settings.match_format) || 5);
      const boards = Array.from({ length: count }, (_, i) => ({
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

  // Downloadable Poster Canvas for WhatsApp
  const downloadPosterImage = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 900;
    canvas.height = 600;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#090507';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 8;
    ctx.strokeRect(20, 20, 860, 560);

    ctx.fillStyle = '#ef4444';
    ctx.font = 'bold 42px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(settings.tournament_name, 450, 90);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(waType === 'standings' ? 'POINTS TABLE' : waType === 'results' ? 'RECENT RESULTS' : 'TOP SCORERS', 450, 135);

    ctx.textAlign = 'left';
    ctx.font = '20px monospace';
    let y = 200;
    const lines = generateWhatsAppText().split('\n').slice(2).filter(Boolean);
    lines.slice(0, 10).forEach(line => {
      ctx.fillStyle = '#f1f5f9';
      ctx.fillText(line.replace(/\*/g, ''), 60, y);
      y += 38;
    });

    const link = document.createElement('a');
    link.download = `butchers-liga-${waType}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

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
      {/* Header */}
      <header className="flex flex-col md:flex-row justify-between items-center bg-[#12090c]/95 border border-red-900/50 rounded-2xl p-5 mb-5 shadow-[0_0_35px_rgba(220,38,38,0.12)] gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-red-600 to-red-950 border border-red-500/40 flex items-center justify-center shadow-lg shadow-red-600/20">
            <Trophy className="w-7 h-7 text-white" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="px-2 py-0.5 text-[10px] font-black uppercase tracking-wider bg-red-600 text-white rounded">ESTD. 2018</span>
              <span className="px-2 py-0.5 text-[10px] font-bold uppercase bg-amber-500/15 text-amber-400 border border-amber-500/30 rounded">⚡ {settings.match_format}v{settings.match_format} • {settings.max_subs || 0} SUBS</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-black tracking-tight uppercase">
              <span className="text-white">BUTCHERS </span><span className="text-red-500">LIGA</span>
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => setSoundOn(!soundOn)}
            className={`flex items-center gap-1.5 text-xs font-bold px-3.5 py-2 rounded-xl border transition ${soundOn ? 'bg-emerald-950/60 text-emerald-400 border-emerald-700/50' : 'bg-zinc-900 text-zinc-400 border-zinc-700'}`}
          >
            {soundOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />} {soundOn ? 'Sound: ON' : 'Sound: OFF'}
          </button>
          <button
            onClick={() => { navigator.clipboard.writeText(window.location.href); alert('Live Hub Link Copied!'); }}
            className="flex items-center gap-1.5 bg-[#1b0d11] hover:bg-red-950/60 text-red-400 border border-red-900/60 text-xs font-bold px-3.5 py-2 rounded-xl transition"
          >
            <ExternalLink className="w-3.5 h-3.5" /> Live Link
          </button>
          {role !== 'public' ? (
            <button onClick={() => { setRole('public');
                                     localStorage.removeItem('butchers_role');
  localStorage.removeItem('butchers_team_id');
                                     setMyTeamId(''); setActiveTab('home'); }} className="bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700 text-xs font-bold px-3.5 py-2 rounded-xl">
              Logout ({role})
            </button>
          ) : (
            <button onClick={() => setActiveTab('login')} className="flex items-center gap-1.5 bg-[#1b0d11] hover:bg-red-950/60 text-zinc-200 border border-red-900/60 text-xs font-bold px-3.5 py-2 rounded-xl">
              <Lock className="w-3.5 h-3.5 text-red-500" /> Switch Role
            </button>
          )}
        </div>
      </header>

      {/* Navigation Pill Bar */}
      {/* Clean 5 Main Tabs + Sub-Tabs Navigation */}
        <div className="mb-6 space-y-2.5">
          <nav className={`grid ${role === 'admin' ? 'grid-cols-5' : 'grid-cols-4'} gap-1.5 sm:gap-2 bg-[#12090c] p-1.5 rounded-2xl border border-red-950/80`}>
            {[
              { id: 'home', label: 'HOME', tabs: ['home'] },
              { id: 'auction_group', label: 'AUCTION', tabs: ['auction', 'register'] },
              { id: 'matches_group', label: 'MATCHES', tabs: ['fixtures', 'standings', 'knockouts'] },
              { id: 'teams_group', label: 'TEAMS', tabs: ['squads', 'stats', 'wapreview'] },
              ...(role === 'admin' ? [{ id: 'admin_group', label: 'ADMIN', tabs: ['admin'] }] : []),
            ].map(group => {
              const isActive = group.tabs.includes(activeTab);
              return (
                <button
                  key={group.id}
                  onClick={() => setActiveTab(group.tabs[0])}
                  className={`py-2.5 px-1 sm:px-3 rounded-xl text-[11px] sm:text-xs font-extrabold tracking-wide transition ${
                    isActive
                      ? 'bg-red-600 text-white shadow-lg shadow-red-900/40'
                      : 'text-zinc-400 hover:text-white hover:bg-red-950/40'
                  }`}
                >
                  {group.label}
                </button>
              );
            })}
          </nav>

          {/* Sub-Tabs (Pills) */}
          {['auction', 'register'].includes(activeTab) && (
            <div className="flex justify-center gap-2">
              <button
                onClick={() => setActiveTab('auction')}
                className={`px-4 py-1.5 rounded-full text-xs font-bold transition ${
                  activeTab === 'auction'
                    ? 'bg-red-600/20 text-red-400 border border-red-500/50'
                    : 'bg-[#12090c] text-zinc-400 border border-red-950/60 hover:text-white'
                }`}
              >
                Live Auction
              </button>
              <button
                onClick={() => setActiveTab('register')}
                className={`px-4 py-1.5 rounded-full text-xs font-bold transition ${
                  activeTab === 'register'
                    ? 'bg-red-600/20 text-red-400 border border-red-500/50'
                    : 'bg-[#12090c] text-zinc-400 border border-red-950/60 hover:text-white'
                }`}
              >
                Register
              </button>
            </div>
          )}

         {['fixtures', 'standings', 'knockouts', 'stats'].includes(activeTab) && (
        <div className="flex justify-center gap-2">
          {[
            { id: 'fixtures', label: 'Fixtures' },
            { id: 'standings', label: 'Table' },
            { id: 'knockouts', label: 'Knockouts' },
            { id: 'stats', label: 'Scorers & MVP' },
          ].map(sub => (
                <button
                  key={sub.id}
                  onClick={() => setActiveTab(sub.id)}
                  className={`px-4 py-1.5 rounded-full text-xs font-bold transition ${
                    activeTab === sub.id
                      ? 'bg-red-600/20 text-red-400 border border-red-500/50'
                      : 'bg-[#12090c] text-zinc-400 border border-red-950/60 hover:text-white'
                  }`}
                >
                  {sub.label}
                </button>
              ))}
            </div>
          )}
{['squads', 'wapreview'].includes(activeTab) && (
          
            <div className="flex justify-center gap-2">
              {[
                { id: 'squads', label: 'Squads' },
               
                { id: 'wapreview', label: 'WA Preview' },
              ].map(sub => (
                <button
                  key={sub.id}
                  onClick={() => setActiveTab(sub.id)}
                  className={`px-4 py-1.5 rounded-full text-xs font-bold transition ${
                    activeTab === sub.id
                      ? 'bg-red-600/20 text-red-400 border border-red-500/50'
                      : 'bg-[#12090c] text-zinc-400 border border-red-950/60 hover:text-white'
                  }`}
                >
                  {sub.label}
                </button>
              ))}
            </div>
          )}
        </div>

      {/* HOME TAB */}
      {activeTab === 'home' && (
        <div className="space-y-6">
          <div className="bg-gradient-to-br from-[#190a0e] via-[#12080b] to-[#1f0a0f] border border-red-900/50 rounded-2xl p-6 md:p-8 shadow-[0_0_40px_rgba(185,28,28,0.15)]">
            <div className="flex flex-col md:flex-row items-start gap-5">
              <div className="w-16 h-16 rounded-2xl bg-red-600/15 border border-red-500/40 flex items-center justify-center shrink-0">
                <Flame className="w-9 h-9 text-red-500" />
              </div>
              <div className="flex-1">
                <span className="inline-block px-3 py-1 rounded-full bg-red-950/80 border border-red-800/60 text-red-400 text-[11px] font-extrabold uppercase tracking-wider mb-3">
                  FORMAT: {settings.match_format}v{settings.match_format} ({settings.max_subs || 0} SUBS ALLOWED)
                </span>
                <h2 className="text-2xl md:text-4xl font-black text-white tracking-tight mb-3">WELCOME TO {settings.tournament_name}</h2>
                <p className="text-sm text-zinc-300 leading-relaxed max-w-3xl mb-6">
                  Official community hub for live auction bidding, custom {settings.match_format}v{settings.match_format} clan battles, automatic standings, and knockout brackets.
                </p>
                <div className="flex flex-wrap gap-3">
                  <button onClick={() => setActiveTab('fixtures')} className="flex items-center gap-2 bg-[#1e1014] hover:bg-red-950/60 text-white border border-red-900/60 px-5 py-2.5 rounded-xl text-xs font-extrabold uppercase">
                    <Calendar className="w-4 h-4 text-red-500" /> VIEW FIXTURES
                  </button>
                  <button onClick={() => setActiveTab('auction')} className="flex items-center gap-2 bg-red-600 hover:bg-red-500 text-white px-5 py-2.5 rounded-xl text-xs font-extrabold uppercase shadow-lg shadow-red-600/25">
                    <Gavel className="w-4 h-4" /> LIVE AUCTION
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-[#12090c] border border-red-950/80 rounded-2xl p-5">
              <p className="text-[11px] font-bold text-zinc-400 uppercase mb-2">REGISTERED PLAYERS</p>
              <p className="text-3xl font-black text-amber-400">{players.length}</p>
            </div>
            <div className="bg-[#12090c] border border-red-950/80 rounded-2xl p-5">
              <p className="text-[11px] font-bold text-zinc-400 uppercase mb-2">TEAMS</p>
              <p className="text-3xl font-black text-red-500">{teams.length}</p>
            </div>
            <div className="bg-[#12090c] border border-red-950/80 rounded-2xl p-5">
              <p className="text-[11px] font-bold text-zinc-400 uppercase mb-2">SQUAD SIGNED</p>
              <p className="text-3xl font-black text-emerald-400">{signedPlayersCount}</p>
            </div>
            <div className="bg-[#12090c] border border-red-950/80 rounded-2xl p-5">
              <p className="text-[11px] font-bold text-zinc-400 uppercase mb-2">MATCHES PLAYED</p>
              <p className="text-3xl font-black text-white">{completedMatchesCount}</p>
            </div>
          </div>
        </div>
      )}

      {/* LIVE AUCTION TAB (With 15s Timer + Sound + Player Photos) */}
    
       

        {activeTab === 'auction' && (
          <div className="space-y-5">
            {/* Online Captains Bar */}
            <div className="flex flex-wrap items-center gap-2 bg-[#12090c] border border-red-950/80 p-3 rounded-2xl">
              <span className="text-[11px] font-bold text-zinc-400 uppercase mr-1">Captains Live:</span>
              {teams.map(t => {
                const isOnline = onlineTeams.includes(t.id);
                return (
                  <div key={t.id} className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#0b0507] border border-red-950 text-xs">
                    <span className={`w-2 h-2 rounded-full ${isOnline ? 'bg-green-500 animate-pulse' : 'bg-zinc-600'}`} />
                    <span className="font-bold text-white">{t.captain_name}</span>
                    <span className="text-[10px] text-zinc-500">({t.name})</span>
                  </div>
                );
              })}
            </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-[#12090c] border border-red-900/50 rounded-2xl p-6">
            <div className="flex justify-between items-center mb-4">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-extrabold bg-red-600/20 text-red-400 border border-red-500/40">
                <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" /> LIVE AUCTION ROOM
              </span>
             {auction.is_active && currentAuctionPlayer && (
                <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl font-black text-sm border ${timeLeft <= 5 ? 'bg-red-600 text-white border-red-400 animate-pulse' : 'bg-[#0b0507] text-amber-400 border-amber-500/40'}`}>
                  <Timer className="w-4 h-4" /> {timeLeft}s
                </span>
              )}
            </div>

            {auction.is_active && currentAuctionPlayer ? (
              <div className="bg-[#0b0507] border border-red-900/60 rounded-2xl p-6 text-center">
                {currentAuctionPlayer.photo_url && (
                  <img src={currentAuctionPlayer.photo_url} alt={currentAuctionPlayer.full_name} className="w-24 h-24 rounded-full object-cover mx-auto mb-3 border-2 border-red-500 shadow-lg shadow-red-600/20" />
                )}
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
                    <p className="text-lg font-bold text-amber-400 truncate mt-1">{highestBidderTeam ? highestBidderTeam.name : 'No Bids Yet'}</p>
                  </div>
                </div>

              {role === 'captain' && myTeamId && (() => {
                    const alreadyBoughtInPool = currentAuctionPlayer && players.some(
                      p => !p.is_captain && p.team_id === myTeamId && p.status === 'sold' && p.pool === currentAuctionPlayer.pool
                    );
                    return (
                      <button
                        onClick={() => placeBid(myTeamId)}
                        disabled={auction.highest_bidder_team_id === myTeamId || alreadyBoughtInPool}
                        className="w-full max-w-md py-4 rounded-xl font-black text-lg bg-red-600 hover:bg-red-500 disabled:bg-zinc-900 disabled:text-zinc-500 text-white shadow-lg shadow-red-600/25"
                      >
                        {alreadyBoughtInPool
                          ? `ALREADY BOUGHT FROM ${currentAuctionPlayer.pool}`
                          : auction.highest_bidder_team_id === myTeamId
                          ? 'YOU HOLD HIGHEST BID'
                          : `BID ${auction.highest_bidder_team_id ? auction.current_bid + (auction.current_bid < 1000 ? 100 : 200) : auction.current_bid} COINS`}
                      </button>
                    );
                  })()}

                {role === 'admin' && (
                  <div className="mt-6 pt-6 border-t border-red-950">
                    <div className="flex flex-wrap justify-center gap-2 mb-4">
                      {teams.map(t => (
                        <button key={t.id} onClick={() => placeBid(t.id)} className="px-3 py-1.5 bg-[#1a0d11] hover:bg-red-950 rounded-lg text-xs font-bold border border-red-900/60">
                          + Bid {t.name}
                        </button>
                      ))}
                    </div>
                    <div className="flex justify-center gap-3">
                      <button onClick={markPlayerSold} className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 rounded-xl font-bold text-sm">✅ SOLD!</button>
                      <button onClick={markPlayerUnsold} className="px-6 py-2.5 bg-red-700 hover:bg-red-600 rounded-xl font-bold text-sm">❌ UNSOLD</button>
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

           
          </div>

          <div className="bg-[#12090c] border border-red-900/50 rounded-2xl p-5">
            <h3 className="text-base font-bold mb-4 flex items-center gap-2"><Shield className="w-4 h-4 text-red-500" /> Team Purses</h3>
            <div className="space-y-3">
              {teams.map(team => {
                const count = players.filter(p => p.team_id === team.id).length;
                return (
                  <div key={team.id} className="bg-[#0b0507] border border-red-950 p-3.5 rounded-xl flex items-center gap-3">
                    {team.logo_url ? (
                      <img src={team.logo_url} alt={team.name} className="w-10 h-10 rounded-lg object-cover border border-red-900/60" />
                    ) : (
                      <div className="w-10 h-10 rounded-lg bg-red-950/60 flex items-center justify-center font-black text-red-400 text-xs">{team.name.slice(0, 2).toUpperCase()}</div>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-center mb-0.5">
                        <span className="font-bold text-sm truncate">{team.name}</span>
                        <span className="text-xs font-mono text-red-400">{team.remaining_purse}</span>
                      </div>
                      <div className="flex justify-between text-[11px] text-zinc-400">
                        <span>{team.captain_name}</span>
                        <span>Squad: {count}/{settings.max_squad_size}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

{/* Pools & Players Panel */}
            <div className="bg-[#12090c] border border-red-950/80 rounded-2xl p-4 mt-5">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-3 border-b border-red-950">
                <div className="flex items-center gap-3">
                  <h3 className="text-sm font-black text-white uppercase">Pools & Players</h3>
                  <select
                    value={selectedPool}
                    onChange={e => setSelectedPool(e.target.value)}
                    className="bg-[#0b0507] border border-red-900/60 text-white text-xs font-bold px-3 py-1.5 rounded-lg"
                  >
                    {allPools.map(pool => (
                      <option key={pool} value={pool}>{pool}</option>
                    ))}
                  </select>
                </div>

                {role === 'admin' && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button onClick={handleAutoSplitPools} className="text-[11px] font-bold px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white">
                      Auto Split Pools
                    </button>
                    <button
              type="button"
              onClick={handleResetAuction}
              className="text-[11px] font-bold px-3 py-1.5 rounded-lg bg-red-600/20 hover:bg-red-600/30 text-red-400 border border-red-500/50 transition"
            >
              Reset Auction
            </button>
                  
                    <button onClick={handleAddPool} className="text-[11px] font-bold px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white">
                      + New Pool
                    </button>
                    {selectedPool !== 'Pool A' && (
                      <button onClick={() => handleDeletePool(selectedPool)} className="text-[11px] font-bold px-3 py-1.5 rounded-lg bg-red-950 hover:bg-red-800 text-red-400">
                        Delete Pool
                      </button>
                    )}
                  </div>
                )}
              </div>

              {(() => {
                const poolPlayers = players.filter(p => !p.is_captain && (p.pool || 'Pool A') === selectedPool);
                const unsoldInPool = poolPlayers.filter(p => p.status !== 'sold');
                const teamsWithPlayerInPool = new Set(poolPlayers.filter(p => p.status === 'sold').map(p => p.team_id));
                const missingTeams = teams.filter(t => !teamsWithPlayerInPool.has(t.id));

                return (
                  <div className="space-y-3">
                    {role === 'admin' && unsoldInPool.length === 1 && missingTeams.length === 1 && (
                      <div className="flex items-center justify-between bg-amber-500/10 border border-amber-500/40 p-3 rounded-xl">
                        <span className="text-xs text-amber-300 font-bold">
                         Last player <b>{unsoldInPool[0].full_name}</b> &rarr; <b>{missingTeams[0].name}</b> team-ilek assign cheyyaam:
                        </span>
                        <button
                          onClick={() => handleAssignPlayerDirect(unsoldInPool[0], missingTeams[0])}
                          className="text-xs font-extrabold px-3 py-1.5 rounded-lg bg-amber-500 text-black hover:bg-amber-400"
                        >
                          Assign to {missingTeams[0].name}
                        </button>
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                      {poolPlayers.map(p => {
                        const soldTeam = teams.find(t => t.id === p.team_id);
                        return (
                          <div key={p.id} className="flex items-center justify-between bg-[#0b0507] border border-red-950 p-3 rounded-xl">
                            <div>
                              <p className="text-sm font-bold text-white">{p.full_name}</p>
                              <p className="text-[11px] text-zinc-400">
                                {p.position} • {p.status === 'sold' ? `SOLD (${soldTeam?.name} - ${p.sold_price})` : 'UNSOLD / READY'}
                              </p>
                            </div>
                            {role === 'admin' && (
                              <div className="flex items-center gap-1.5">
                                <button
                                  onClick={() => callPlayerToAuction(p)}
                                  className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-amber-600/20 text-amber-400 border border-amber-500/40 hover:bg-amber-600 hover:text-white"
                                >
                                  {p.status === 'sold' ? 'Re-Call' : 'Call'}
                                </button>
                                <button
                                  onClick={() => handleDeletePlayer(p)}
                                  className="text-xs text-red-500 hover:text-red-300 px-1.5 py-1 rounded bg-red-950/40"
                                >
                                  ✕
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
      )}

      {/* REGISTER TAB */}
      {activeTab === 'register' && (
        <div className="max-w-lg mx-auto bg-[#12090c] border border-red-900/50 rounded-2xl p-6">
         <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
            <div>
              <h2 className="text-xl font-black mb-1 uppercase">Player Registration</h2>
              <p className="text-xs text-zinc-400">Enter your details & photo link to join the live auction.</p>
            </div>
           {role === 'admin' && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(`${window.location.origin}/register`);
                alert('Registration link copied!');
              }}
              className="px-3 py-1.5 bg-amber-600/20 hover:bg-amber-600/30 text-amber-400 border border-amber-500/40 rounded-lg text-xs font-extrabold uppercase"
            >
              Copy Reg Link
            </button>

            <button
              type="button"
              onClick={handleToggleRegistration}
              className={`text-[11px] font-black uppercase px-3 py-1.5 rounded-lg border transition ${
                settings.registration_open === false
                  ? 'bg-emerald-600/20 border-emerald-500/50 text-emerald-400 hover:bg-emerald-600/30'
                  : 'bg-red-600/20 border-red-500/50 text-red-400 hover:bg-red-600/30'
              }`}
            >
              {settings.registration_open === false ? 'Open Registration' : 'Close Registration'}
    </button>
          </div>
        )}
      </div>
          <form onSubmit={handleRegisterPlayer} className="space-y-4">
              <input
                required
                type="text"
                placeholder="Full Name *"
                value={regForm.full_name}
                onChange={e => setRegForm({ ...regForm, full_name: e.target.value })}
                className="w-full bg-[#0b0507] border border-red-950 rounded-xl px-4 py-2.5 text-sm"
              />
              <input
                required
                type="text"
                placeholder="WhatsApp Number *"
                value={regForm.whatsapp_number}
                onChange={e => setRegForm({ ...regForm, whatsapp_number: e.target.value })}
                className="w-full bg-[#0b0507] border border-red-950 rounded-xl px-4 py-2.5 text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={regForm.highest_division}
                  onChange={e => setRegForm({ ...regForm, highest_division: e.target.value })}
                  className="bg-[#0b0507] border border-red-950 rounded-xl px-4 py-2.5 text-sm"
                >
                  <option value="Div 1">Division 1</option>
                  <option value="Div 2">Division 2</option>
                  <option value="Div 3">Division 3</option>
                  <option value="Div 4">Division 4</option>
                  <option value="Div 5+">Division 5+</option>
                </select>
                <input
                  required
                  type="number"
                  placeholder="Highest Ranking (eg: 8000) *"
                  value={regForm.highest_ranking}
                  onChange={e => setRegForm({ ...regForm, highest_ranking: e.target.value })}
                  className="bg-[#0b0507] border border-red-950 rounded-xl px-4 py-2.5 text-sm"
                />
              </div>
              <input
                type="text"
                placeholder="eFootball / PES Username (Optional)"
                value={regForm.pes_username}
                onChange={e => setRegForm({ ...regForm, pes_username: e.target.value })}
                className="w-full bg-[#0b0507] border border-red-950 rounded-xl px-4 py-2.5 text-sm"
              />
              
              <button type="submit" className="w-full py-3 bg-red-600 hover:bg-red-500 text-white font-extrabold rounded-xl text-sm uppercase">
                Submit Registration
              </button>
              {regSuccess && (
                <div className="flex items-center gap-2 text-emerald-400 text-xs bg-emerald-500/10 p-3 rounded-xl border border-emerald-500/40">
                  <CheckCircle className="w-4 h-4" /> Registered successfully!
                </div>
              )}
            </form>

              {/* ADMIN: Registered Players Table */}
            {role === 'admin' && (
              <div className="mt-8 bg-[#12090c] border border-red-950/80 rounded-2xl p-4">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-3 border-b border-red-950">
                  <div>
                    <h3 className="text-sm font-black text-amber-400 uppercase">
                      Admin: Registered Players ({players.filter(p => !p.is_captain).length})
                    </h3>
                    <p className="text-[11px] text-zinc-400">
                      Edit, delete, or split registered players into pools.
                    </p>
                  </div>
                 <div className="flex flex-wrap items-center gap-2">
              <select
                value={poolCount}
                onChange={(e) => setPoolCount(Number(e.target.value))}
                className="bg-[#0b0507] border border-red-950 rounded-xl px-3 py-2 text-xs font-bold text-white outline-none"
              >
                <option value={2}>2 Pools (A - B)</option>
                <option value={3}>3 Pools (A - C)</option>
                <option value={4}>4 Pools (A - D)</option>
                <option value={5}>5 Pools (A - E)</option>
              </select>

              <select
                value={sortMethod}
                onChange={(e) => setSortMethod(e.target.value)}
                className="bg-[#0b0507] border border-red-950 rounded-xl px-3 py-2 text-xs font-bold text-white outline-none"
              >
                <option value="rank_asc">Best Rank First</option>
                <option value="div_rank">Division + Rank</option>
                <option value="snake">Balanced (Snake)</option>
              </select>

              <button
                type="button"
                onClick={handleAutoSplitPools}
                className="text-xs font-extrabold px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white"
              >
                Auto-Sort & Split into Pools
              </button>
            </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="text-zinc-500 border-b border-red-950/60">
                        <th className="py-2 pr-3">#</th>
                        <th className="py-2 pr-3">PLAYER NAME</th>
                        <th className="py-2 pr-3">PHONE</th>
                        <th className="py-2 pr-3">DIVISION</th>
                        <th className="py-2 pr-3">HIGH RANK</th>
                        <th className="py-2 pr-3">TARGET POOL</th>
                        <th className="py-2 text-right">ACTION</th>
                      </tr>
                    </thead>
                    <tbody>
                      {players.filter(p => !p.is_captain).map((p, idx) => (
                        <tr key={p.id} className="border-b border-red-950/40 hover:bg-red-950/20">
                          <td className="py-2.5 pr-3 text-amber-400 font-bold">#{idx + 1}</td>
                          <td className="py-2.5 pr-3">
                            <p className="font-bold text-white uppercase">{p.full_name}</p>
                            <p className="text-[10px] text-zinc-500">{p.pes_username}</p>
                          </td>
                          <td className="py-2.5 pr-3 text-zinc-300">{p.whatsapp_number || '-'}</td>
                          <td className="py-2.5 pr-3 text-emerald-400 font-bold">{p.highest_division || 'Div 1'}</td>
                          <td className="py-2.5 pr-3 text-white font-bold">{p.highest_ranking || '-'}</td>
                          <td className="py-2.5 pr-3">
                            <span className="px-2 py-0.5 rounded bg-red-600/20 text-red-400 border border-red-500/40 font-bold">
                              {p.pool || 'Pool A'}
                            </span>
                          </td>
                          <td className="py-2.5 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setEditingPlayer(p)}
                              className="text-xs text-amber-400 hover:text-amber-300 px-2 py-1 rounded bg-amber-950/40 mr-1"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeletePlayer(p)}
                              className="text-xs text-red-500 hover:text-red-300 px-2 py-1 rounded bg-red-950/40"
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
        </div>
      )}

      {/* SQUADS TAB (With Logos & Player Avatars) */}
      {activeTab === 'squads' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {teams.map(team => {
            const squad = players.filter(p => p.team_id === team.id);

            const teamMatches = matches.filter(
              m => m.status === 'completed' && (m.home_team_id === team.id || m.away_team_id === team.id)
            );
            const teamGP = teamMatches.length;
            const teamGA = teamMatches.reduce((sum, m) => {
              return sum + (m.home_team_id === team.id ? Number(m.away_boards_won || 0) : Number(m.home_boards_won || 0));
            }, 0);
            
            return (
              <div key={team.id} className="bg-[#12090c] border border-red-900/50 rounded-2xl p-5">
                <div className="flex justify-between items-center mb-4 pb-3 border-b border-red-950">
                  <div className="flex items-center gap-3">
                    {team.logo_url ? (
                      <img src={team.logo_url} alt={team.name} className="w-10 h-10 rounded-lg object-cover border border-red-500/40" />
                    ) : (
                      <div className="w-10 h-10 rounded-lg bg-red-950/60 flex items-center justify-center font-black text-red-400 text-xs">{team.name.slice(0, 2).toUpperCase()}</div>
                    )}
                    <div>
                      <h3 className="text-base font-black text-white">{team.name}</h3>
                      <p className="text-xs text-zinc-400">Capt: {team.captain_name}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs bg-red-600/20 text-red-400 px-2.5 py-1 rounded-lg font-bold">{squad.length}/{settings.max_squad_size}</span>
                    {role === 'admin' && (
                      <button
                        onClick={() => handleDeleteTeam(team.id, team.name)}
                        className="text-[10px] font-bold px-2 py-1 rounded-lg bg-red-950/60 hover:bg-red-600 text-red-400 hover:text-white border border-red-900/50 transition"
                        title="Delete Team"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>
                <div className="space-y-2">
                  {squad.map(p => (
                    <div key={p.id} className="flex justify-between items-center text-sm bg-[#0b0507] px-3 py-2 rounded-lg border border-red-950">
                      <div className="flex items-center gap-2">
                        {p.photo_url && <img src={p.photo_url} alt={p.full_name} className="w-6 h-6 rounded-full object-cover" />}
                        <div>
                            <div>{p.full_name} {p.is_captain && '👑'}</div>
                            {(() => {
                              const pGoals = matches.reduce((sum, m) => {
                                const evs = Array.isArray(m.goal_events) ? m.goal_events : [];
                                const found = evs.find(g => g.player_id === p.id);
                                return sum + (found ? Number(found.goals || 0) : 0);
                              }, 0);
                              const pMVPs = matches.filter(m => m.mvp_player_id === p.id).length;
                              return (
                                <div className="flex items-center gap-2 text-[10px] font-bold text-zinc-400 mt-0.5">
                                  <span>GP: <b className="text-white">{teamGP}</b></span>
                                  <span>G: <b className="text-emerald-400">{pGoals}</b></span>
                                  <span>GA: <b className="text-red-400">{teamGA}</b></span>
                                  <span>MVP: <b className="text-amber-400">{pMVPs}</b></span>
                                </div>
                              );
                            })()}
                          </div>
                      </div>
                     <div className="flex items-center gap-1.5">
                        <span className="text-xs text-amber-400 font-mono">{p.is_captain ? 'CAPT' : p.sold_price}</span>
                        {role === 'admin' && (
                          <button
                            onClick={() => handleDeletePlayer(p)}
                            className="text-xs text-red-500 hover:text-red-300 font-bold px-1.5 py-0.5 rounded bg-red-950/40 hover:bg-red-900/60"
                            title="Delete Player"
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* FIXTURES TAB */}
      {activeTab === 'fixtures' && (
        <div className="space-y-6">

        {role === 'admin' && (
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#12090c] border border-red-900/60 rounded-2xl p-4">
              <div>
                <h3 className="text-sm font-black uppercase text-white">FIXTURES & KNOCKOUTS ENGINE</h3>
                <p className="text-[11px] text-zinc-400">Double round-robin group stage • Semi-Finals • Grand Final • Manual scores/MVP</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('admin')}
                  className="px-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 text-amber-400 border border-amber-500/40 rounded-lg text-xs font-bold"
                >
                  + Manual Match
                </button>
                <button
                  type="button"
                  onClick={handleGenerateDoubleLegFixtures}
                  className="px-3 py-1.5 bg-red-600 hover:bg-red-500 text-white rounded-lg text-xs font-bold"
                >
                  Auto Double-Leg
                </button>
                <button
                  type="button"
                  onClick={handleResetKOs}
                  className="px-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-700 rounded-lg text-xs font-bold"
                >
                  Reset KOs
                </button>
                <button
                  type="button"
                  onClick={handleClearAllMatches}
                  className="px-3 py-1.5 bg-red-950/80 hover:bg-red-900 text-red-400 border border-red-800/50 rounded-lg text-xs font-bold"
                >
                  Clear All
                </button>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#12090c] border border-red-900/40 rounded-xl px-3 py-2">
            <span className="text-xs font-extrabold uppercase text-zinc-300">
              Total Fixtures: {matches.length}
            </span>
            <button
              type="button"
              onClick={handleCopyWAFixtures}
              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold"
            >
              Copy WA Fixtures
            </button>
          </div>
          {matches.map(match => {
            const homeTeam = teams.find(t => t.id === match.home_team_id);
            const awayTeam = teams.find(t => t.id === match.away_team_id);
            const boards = subGames.filter(sg => sg.match_id === match.id);
            const homeSquad = players.filter(p => p.team_id === match.home_team_id);
            const awaySquad = players.filter(p => p.team_id === match.away_team_id);
            return (
              <div key={match.id} className="bg-[#12090c] border border-red-900/50 rounded-2xl p-5">
                <div className="flex justify-between items-center mb-4 pb-3 border-b border-red-950">
                  <span className="text-xs font-extrabold uppercase text-red-500">Match #{match.match_number} • {match.round_name}</span>
                {role === 'admin' && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setScoringMatch(match);
                        setMatchScoreForm({
                          home_boards_won: match.home_boards_won ?? 0,
                          away_boards_won: match.away_boards_won ?? 0,
                          mvp_player_id: match.mvp_player_id || '',
                          goal_events: Array.isArray(match.goal_events) ? match.goal_events : []
                        });
                      }}
                      className="text-xs font-bold px-2.5 py-1 rounded-lg bg-amber-600/20 text-amber-400 border border-amber-500/40 hover:bg-amber-600/30"
                    >
                      Score / MVP
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteMatch(match.id)}
                      className="text-xs font-bold px-2.5 py-1 rounded-lg bg-red-950/60 text-red-400 border border-red-800/40 hover:bg-red-900/50"
                    >
                      Delete
                    </button>
                    <select value={match.status} onChange={async e => await supabase.from('matches').update({ status: e.target.value }).eq('id', match.id)} className="bg-[#0b0507] border border-red-900/60 text-xs rounded-lg px-2 py-1 text-white">
                      <option value="lineup_open">Lineup Open</option>
                      <option value="live">Live</option>
                      <option value="completed">Completed</option>
                    </select>
                  </div>
                )}
                </div>
                <div className="grid grid-cols-3 items-center text-center mb-6">
                  <h3 className="text-lg font-black">{homeTeam?.name || 'Home'}</h3>
                  <div className="bg-[#0b0507] border border-red-900/50 py-3 px-4 rounded-2xl">
                    <p className="text-2xl font-black text-red-500">{match.home_boards_won} - {match.away_boards_won}</p>
                    <p className="text-[10px] text-zinc-500 uppercase">{boards.length} Boards</p>
                  </div>
                  <h3 className="text-lg font-black">{awayTeam?.name || 'Away'}</h3>
                </div>
                <div className="space-y-2">
                  {boards.map(board => (
                    <div key={board.id} className="grid grid-cols-12 items-center gap-2 bg-[#0b0507] p-3 rounded-xl border border-red-950 text-xs">
                      <div className="col-span-2 font-bold text-zinc-400">Board {board.board_number}</div>
                      <div className="col-span-4">
                        {role === 'admin' || (role === 'captain' && myTeamId === match.home_team_id) ? (
                          <select value={board.home_player_id || ''} onChange={e => assignBoardPlayer(board.id, 'home', e.target.value)} className="w-full bg-[#160b0e] border border-red-900/60 rounded-lg px-2 py-1">
                            <option value="">-- Starting --</option>
                            {homeSquad.map(p => <option key={p.id} value={p.id}>{p.full_name}</option>)}
                          </select>
                        ) : <span>{players.find(p => p.id === board.home_player_id)?.full_name || 'TBD'}</span>}
                      </div>
                      <div className="col-span-2 flex justify-center gap-1">
                        {role === 'admin' ? (
                          <>
                            <input type="number" min="0" value={board.home_goals} onChange={e => updateSubGameScore(board, e.target.value, board.away_goals)} className="w-10 text-center bg-[#160b0e] border border-red-900/60 rounded py-1 font-bold" />
                            <span>-</span>
                            <input type="number" min="0" value={board.away_goals} onChange={e => updateSubGameScore(board, board.home_goals, e.target.value)} className="w-10 text-center bg-[#160b0e] border border-red-900/60 rounded py-1 font-bold" />
                          </>
                        ) : <span className="font-black text-red-500">{board.home_goals} - {board.away_goals}</span>}
                      </div>
                      <div className="col-span-4 text-right">
                        {role === 'admin' || (role === 'captain' && myTeamId === match.away_team_id) ? (
                          <select value={board.away_player_id || ''} onChange={e => assignBoardPlayer(board.id, 'away', e.target.value)} className="w-full bg-[#160b0e] border border-red-900/60 rounded-lg px-2 py-1">
                            <option value="">-- Starting --</option>
                            {awaySquad.map(p => <option key={p.id} value={p.id}>{p.full_name}</option>)}
                          </select>
                        ) : <span>{players.find(p => p.id === board.away_player_id)?.full_name || 'TBD'}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* STANDINGS TAB */}
      {activeTab === 'standings' && (
        <div className="bg-[#12090c] border border-red-900/50 rounded-2xl overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#0b0507] text-zinc-400 text-xs uppercase border-b border-red-950">
              <tr>
                <th className="px-4 py-3.5">#</th><th className="px-4 py-3.5">Team</th>
                <th className="px-4 py-3.5 text-center">P</th><th className="px-4 py-3.5 text-center">W</th>
                <th className="px-4 py-3.5 text-center">D</th><th className="px-4 py-3.5 text-center">L</th>
                <th className="px-4 py-3.5 text-center">GD</th><th className="px-4 py-3.5 text-center text-red-500">PTS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-red-950/60">
              {pointsTable.map((t, idx) => (
                <tr key={t.id}>
                  <td className="px-4 py-3.5 font-bold text-zinc-400">{idx + 1}</td>
                  <td className="px-4 py-3.5 font-extrabold text-white">{t.name}</td>
                  <td className="px-4 py-3.5 text-center">{t.p}</td>
                  <td className="px-4 py-3.5 text-center text-emerald-400">{t.w}</td>
                  <td className="px-4 py-3.5 text-center">{t.d}</td>
                  <td className="px-4 py-3.5 text-center text-red-400">{t.l}</td>
                  <td className="px-4 py-3.5 text-center">{t.gd > 0 ? `+${t.gd}` : t.gd}</td>
                  <td className="px-4 py-3.5 text-center font-black text-red-500">{t.pts}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* AUTO KNOCKOUT BRACKET TAB */}
      {activeTab === 'knockouts' && (
        <div className="bg-[#12090c] border border-red-900/50 rounded-2xl p-6">
          <h2 className="text-xl font-black uppercase mb-6 text-center text-red-500">🏆 AUTO KNOCKOUT BRACKET (TOP 4)</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-[#0b0507] border border-red-900/60 rounded-2xl p-5">
              <span className="text-xs font-extrabold text-amber-400 uppercase">Semi-Final 1 (1st vs 4th)</span>
              <div className="mt-3 space-y-2">
                <div className="flex justify-between p-3 bg-[#160b0e] rounded-xl font-bold"><span>#1 {pointsTable[0]?.name || 'TBD'}</span><span className="text-red-500">{pointsTable[0]?.pts ?? 0} Pts</span></div>
                <div className="flex justify-between p-3 bg-[#160b0e] rounded-xl font-bold"><span>#4 {pointsTable[3]?.name || 'TBD'}</span><span className="text-red-500">{pointsTable[3]?.pts ?? 0} Pts</span></div>
              </div>
            </div>
            <div className="bg-[#0b0507] border border-red-900/60 rounded-2xl p-5">
              <span className="text-xs font-extrabold text-amber-400 uppercase">Semi-Final 2 (2nd vs 3rd)</span>
              <div className="mt-3 space-y-2">
                <div className="flex justify-between p-3 bg-[#160b0e] rounded-xl font-bold"><span>#2 {pointsTable[1]?.name || 'TBD'}</span><span className="text-red-500">{pointsTable[1]?.pts ?? 0} Pts</span></div>
                <div className="flex justify-between p-3 bg-[#160b0e] rounded-xl font-bold"><span>#3 {pointsTable[2]?.name || 'TBD'}</span><span className="text-red-500">{pointsTable[2]?.pts ?? 0} Pts</span></div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SCORERS & MVP */}
      {activeTab === 'stats' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-[#12090c] border border-red-900/50 rounded-2xl p-5">
            <h3 className="text-lg font-black mb-4 text-amber-400">⚽ GOLDEN BOOT</h3>
            <div className="space-y-2">
              {topScorers.map((p, idx) => (
                <div key={p.id} className="flex justify-between items-center bg-[#0b0507] p-3 rounded-xl border border-red-950">
                  <span className="font-bold">#{idx + 1} {p.full_name}</span>
                  <span className="px-3 py-1 bg-amber-500/15 text-amber-400 font-black rounded-lg text-sm">{p.goals} Goals</span>
                </div>
              ))}
            </div>
          </div>
          <div className="bg-[#12090c] border border-red-900/50 rounded-2xl p-5">
            <h3 className="text-lg font-black mb-4 text-red-500">🏆 MVP LEADERBOARD</h3>
            <div className="space-y-2">
              {mvpList.map((p, idx) => (
                <div key={p.id} className="flex justify-between items-center bg-[#0b0507] p-3 rounded-xl border border-red-950">
                  <span className="font-bold">#{idx + 1} {p.full_name}</span>
                  <span className="px-3 py-1 bg-red-600/20 text-red-400 font-black rounded-lg text-sm">{p.mvpScore} Pts</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* WA PREVIEW + POSTER IMAGE DOWNLOAD */}
      {activeTab === 'wapreview' && (
        <div className="max-w-xl mx-auto bg-[#12090c] border border-red-900/50 rounded-2xl p-6">
          <h2 className="text-lg font-black uppercase mb-2">📲 WhatsApp Share & Poster</h2>
          <div className="flex gap-2 mb-4">
            {[{ id: 'standings', label: 'Points Table' }, { id: 'results', label: 'Results' }, { id: 'scorers', label: 'Top Scorers' }].map(i => (
              <button key={i.id} onClick={() => setWaType(i.id)} className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${waType === i.id ? 'bg-red-600 text-white border-red-500' : 'bg-[#0b0507] text-zinc-400 border-red-950'}`}>{i.label}</button>
            ))}
          </div>
          <pre className="bg-[#0b0507] border border-red-950 rounded-xl p-4 text-xs text-zinc-200 whitespace-pre-wrap font-mono mb-4">{generateWhatsAppText()}</pre>
          <div className="grid grid-cols-2 gap-3">
            <button onClick={() => { navigator.clipboard.writeText(generateWhatsAppText()); setCopiedWa(true); setTimeout(() => setCopiedWa(false), 2000); }} className="py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold rounded-xl text-xs uppercase flex items-center justify-center gap-2">
              <Copy className="w-4 h-4" /> {copiedWa ? 'COPIED!' : 'COPY TEXT'}
            </button>
            <button onClick={downloadPosterImage} className="py-3 bg-red-600 hover:bg-red-500 text-white font-extrabold rounded-xl text-xs uppercase flex items-center justify-center gap-2">
              <Download className="w-4 h-4" /> DOWNLOAD POSTER
            </button>
          </div>
        </div>
      )}

      {/* LOGIN */}
      {activeTab === 'login' && (
        <div className="max-w-md mx-auto bg-[#12090c] border border-red-900/50 rounded-2xl p-6">
          <h2 className="text-xl font-black uppercase mb-4">Switch Role</h2>
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setSelectedLoginType('admin')} className={`py-2.5 rounded-xl text-xs font-extrabold uppercase border ${selectedLoginType === 'admin' ? 'bg-red-600 text-white border-red-500' : 'bg-[#0b0507] text-zinc-400 border-red-950'}`}>Admin</button>
              <button type="button" onClick={() => setSelectedLoginType('captain')} className={`py-2.5 rounded-xl text-xs font-extrabold uppercase border ${selectedLoginType === 'captain' ? 'bg-red-600 text-white border-red-500' : 'bg-[#0b0507] text-zinc-400 border-red-950'}`}>Captain</button>
            </div>
            {selectedLoginType === 'captain' && (
              <select required value={selectedCaptainTeam} onChange={e => setSelectedCaptainTeam(e.target.value)} className="w-full bg-[#0b0507] border border-red-950 rounded-xl px-4 py-2.5 text-sm">
                <option value="">-- Choose Team --</option>
                {teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            )}
            <input required type="password" placeholder="Enter PIN" value={pinInput} onChange={e => setPinInput(e.target.value)} className="w-full bg-[#0b0507] border border-red-950 rounded-xl px-4 py-2.5 text-sm" />
            <button type="submit" className="w-full py-3 bg-red-600 hover:bg-red-500 text-white font-extrabold rounded-xl text-xs uppercase">Login</button>
          </form>
        </div>
      )}

      {/* ADMIN TAB (Custom Format: Any Number of Starting Players & Subs) */}
      {activeTab === 'admin' && role === 'admin' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-[#12090c] border border-red-900/50 rounded-2xl p-5">
            <h3 className="text-base font-black uppercase mb-4">⚙️ Custom Tournament Format</h3>
            <div className="space-y-3 text-sm">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Tournament Name</label>
                <input type="text" value={settings.tournament_name} onChange={e => setSettings({ ...settings, tournament_name: e.target.value })} className="w-full bg-[#0b0507] border border-red-950 rounded-xl px-3 py-2" />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Playing (e.g. 5, 6, 7)</label>
                  <input type="number" min="1" max="15" value={settings.match_format} onChange={e => setSettings({ ...settings, match_format: Number(e.target.value) })} className="w-full bg-[#0b0507] border border-red-950 rounded-xl px-3 py-2 font-bold text-red-400" />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Subs (e.g. 2, 3)</label>
                  <input type="number" min="0" max="10" value={settings.max_subs ?? 2} onChange={e => setSettings({ ...settings, max_subs: Number(e.target.value) })} className="w-full bg-[#0b0507] border border-red-950 rounded-xl px-3 py-2 font-bold text-amber-400" />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Max Squad</label>
                  <input type="number" min="1" max="25" value={settings.max_squad_size} onChange={e => setSettings({ ...settings, max_squad_size: Number(e.target.value) })} className="w-full bg-[#0b0507] border border-red-950 rounded-xl px-3 py-2 font-bold text-emerald-400" />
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
                    <option value="open">Open</option><option value="closed">Closed</option>
                  </select>
                </div>
              </div>
              <button
                onClick={async () => {
                  await supabase.from('tournament_settings').update({
                    tournament_name: settings.tournament_name,
                    match_format: settings.match_format,
                    max_subs: settings.max_subs,
                    max_squad_size: settings.max_squad_size,
                    admin_pin: settings.admin_pin,
                    registration_open: settings.registration_open
                  }).eq('id', 1);
                  alert('Custom Format & Settings Saved!');
                }}
                className="w-full py-2.5 bg-red-600 hover:bg-red-500 text-white font-extrabold rounded-xl text-xs uppercase"
              >
                Save Settings
              </button>
            </div>
          </div>

          <div className="bg-[#12090c] border border-red-900/50 rounded-2xl p-5">
            <h3 className="text-base font-black uppercase mb-4">➕ Add Team & Logo</h3>
            <form onSubmit={handleAddTeam} className="space-y-3 text-sm">
              <input required type="text" placeholder="Team Name" value={teamForm.name} onChange={e => setTeamForm({ ...teamForm, name: e.target.value })} className="w-full bg-[#0b0507] border border-red-950 rounded-xl px-3 py-2" />
              <input required type="text" placeholder="Captain Name" value={teamForm.captain_name} onChange={e => setTeamForm({ ...teamForm, captain_name: e.target.value })} className="w-full bg-[#0b0507] border border-red-950 rounded-xl px-3 py-2" />
             <div>
                <label className="block text-xs text-zinc-400 mb-1">Team Logo (Optional)</label>
                <div className="flex items-center gap-3">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={e => handleImageUpload(e, (base64) => setTeamForm({ ...teamForm, logo_url: base64 }))}
                    className="w-full bg-[#0b0507] border border-red-950 rounded-xl px-3 py-2 text-xs text-zinc-300 file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:bg-red-600 file:text-white file:font-bold file:cursor-pointer"
                  />
                  {teamForm.logo_url && (
                    <img src={teamForm.logo_url} alt="Logo Preview" className="w-10 h-10 rounded-lg object-cover border border-red-500 shrink-0" />
                  )}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input required type="text" placeholder="Captain PIN" value={teamForm.captain_pin} onChange={e => setTeamForm({ ...teamForm, captain_pin: e.target.value })} className="w-full bg-[#0b0507] border border-red-950 rounded-xl px-3 py-2" />
                <input required type="number" placeholder="Purse" value={teamForm.total_purse} onChange={e => setTeamForm({ ...teamForm, total_purse: e.target.value })} className="w-full bg-[#0b0507] border border-red-950 rounded-xl px-3 py-2" />
              </div>
              <button type="submit" className="w-full py-2.5 bg-red-600 hover:bg-red-500 
                      text-white font-extrabold rounded-xl text-xs uppercase">Create Team</button>
            </form>
          </div>

          <div className="bg-[#12090c] border border-red-900/50 rounded-2xl p-5 md:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h3 className="text-base font-black uppercase">📅 Schedule New Match ({settings.match_format}v{settings.match_format})</h3>
          <button
            type="button"
            onClick={handleGenerateDoubleLegFixtures}
            className="px-3 py-1.5 bg-amber-600/20 hover:bg-amber-600/30 text-amber-400 border border-amber-500/40 rounded-xl text-xs font-extrabold uppercase"
          >
            Auto-Generate Double Leg
          </button>
        </div>
            <form onSubmit={handleCreateMatch} className="grid grid-cols-1 md:grid-cols-5 gap-3 text-sm">
              <input type="number" placeholder="Match #" value={matchForm.match_number} onChange={e => setMatchForm({ ...matchForm, match_number: e.target.value })} className="bg-[#0b0507] border border-red-950 rounded-xl px-3 py-2" />
              <input type="text" placeholder="Round" value={matchForm.round_name} onChange={e => setMatchForm({ ...matchForm, round_name: e.target.value })} className="bg-[#0b0507] border border-red-950 rounded-xl px-3 py-2" />
              <select required value={matchForm.home_team_id} onChange={e => setMatchForm({ ...matchForm, home_team_id: e.target.value })} className="bg-[#0b0507] border border-red-950 rounded-xl px-3 py-2">
                <option value="">-- Home Team --</option>
                {teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              <select required value={matchForm.away_team_id} onChange={e => setMatchForm({ ...matchForm, away_team_id: e.target.value })} className="bg-[#0b0507] border border-red-950 rounded-xl px-3 py-2">
                <option value="">-- Away Team --</option>
                {teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              <button type="submit" className="bg-red-600 hover:bg-red-500 text-white font-extrabold rounded-xl py-2 text-xs uppercase">Add Match</button>
            </form>
          </div>
        </div>
      )}

      <footer className="text-center text-[11px] text-zinc-500 mt-10 pt-4 border-t border-red-950/60">
        © 2018–2026 <span className="text-zinc-300 font-bold">BUTCHERS LIGA</span> • All rights reserved.
      </footer>

        {editingPlayer && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <form onSubmit={handleSaveEditPlayer} className="w-full max-w-md bg-[#12090c] border border-red-900 rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-black text-amber-400 uppercase">Edit Player Details</h3>
            <input
              type="text"
              placeholder="Full Name"
              value={editingPlayer.full_name || ''}
              onChange={e => setEditingPlayer({ ...editingPlayer, full_name: e.target.value })}
              className="w-full bg-[#0b0507] border border-red-950 rounded-xl px-3 py-2 text-sm text-white"
            />
            <input
              type="text"
              placeholder="WhatsApp Number"
              value={editingPlayer.whatsapp_number || ''}
              onChange={e => setEditingPlayer({ ...editingPlayer, whatsapp_number: e.target.value })}
              className="w-full bg-[#0b0507] border border-red-950 rounded-xl px-3 py-2 text-sm text-white"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={editingPlayer.highest_division || 'Div 1'}
                onChange={e => setEditingPlayer({ ...editingPlayer, highest_division: e.target.value })}
                className="bg-[#0b0507] border border-red-950 rounded-xl px-3 py-2 text-sm text-white"
              >
                <option value="Div 1">Division 1</option>
                <option value="Div 2">Division 2</option>
                <option value="Div 3">Division 3</option>
                <option value="Div 4">Division 4</option>
                <option value="Div 5+">Division 5+</option>
              </select>
              <input
                type="number"
                placeholder="Highest Ranking"
                value={editingPlayer.highest_ranking || ''}
                onChange={e => setEditingPlayer({ ...editingPlayer, highest_ranking: e.target.value })}
                className="bg-[#0b0507] border border-red-950 rounded-xl px-3 py-2 text-sm text-white"
              />
            </div>
            <input
              type="text"
              placeholder="Pool (eg: Pool A)"
              value={editingPlayer.pool || 'Pool A'}
              onChange={e => setEditingPlayer({ ...editingPlayer, pool: e.target.value })}
              className="w-full bg-[#0b0507] border border-red-950 rounded-xl px-3 py-2 text-sm text-white"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingPlayer(null)}
                className="px-4 py-2 text-xs font-bold rounded-xl bg-zinc-800 text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-extrabold rounded-xl bg-red-600 hover:bg-red-500 text-white"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
      {scoringMatch && (() => {
        const matchPlayers = players.filter(p => p.team_id === scoringMatch.home_team_id || p.team_id === scoringMatch.away_team_id);
        return (
          <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
            <form onSubmit={handleSaveMatchResult} className="w-full max-w-lg bg-[#12090c] border border-red-900 rounded-2xl p-5 space-y-4 max-h-[90vh] overflow-y-auto">
              <h3 className="text-sm font-black text-amber-400 uppercase">
                Match #{scoringMatch.match_number} — Score, Goals & MVP
              </h3>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">Home Score / Boards Won</label>
                  <input
                    type="number"
                    min="0"
                    value={matchScoreForm.home_boards_won}
                    onChange={e => setMatchScoreForm({ ...matchScoreForm, home_boards_won: e.target.value })}
                    className="w-full bg-[#0b0507] border border-red-950 rounded-xl px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">Away Score / Boards Won</label>
                  <input
                    type="number"
                    min="0"
                    value={matchScoreForm.away_boards_won}
                    onChange={e => setMatchScoreForm({ ...matchScoreForm, away_boards_won: e.target.value })}
                    className="w-full bg-[#0b0507] border border-red-950 rounded-xl px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">Match MVP</label>
                <select
                  value={matchScoreForm.mvp_player_id}
                  onChange={e => setMatchScoreForm({ ...matchScoreForm, mvp_player_id: e.target.value })}
                  className="w-full bg-[#0b0507] border border-red-950 rounded-xl px-3 py-2 text-sm text-white"
                >
                  <option value="">-- Select MVP --</option>
                  {matchPlayers.map(p => (
                    <option key={p.id} value={p.id}>{p.full_name}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] text-zinc-400 uppercase font-bold">Individual Player Goals</label>
                  <button
                    type="button"
                    onClick={() => setMatchScoreForm({
                      ...matchScoreForm,
                      goal_events: [...matchScoreForm.goal_events, { player_id: '', goals: 1 }]
                    })}
                    className="text-xs px-2.5 py-1 rounded-lg bg-red-600/20 text-red-400 border border-red-500/40"
                  >
                    + Add Scorer
                  </button>
                </div>
                {matchScoreForm.goal_events.map((g, idx) => (
                  <div key={idx} className="flex gap-2 items-center">
                    <select
                      value={g.player_id}
                      onChange={e => {
                        const updated = [...matchScoreForm.goal_events];
                        updated[idx] = { ...updated[idx], player_id: e.target.value };
                        setMatchScoreForm({ ...matchScoreForm, goal_events: updated });
                      }}
                      className="flex-1 bg-[#0b0507] border border-red-950 rounded-xl px-3 py-2 text-xs text-white"
                    >
                      <option value="">-- Player --</option>
                      {matchPlayers.map(p => (
                        <option key={p.id} value={p.id}>{p.full_name}</option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min="1"
                      value={g.goals}
                      onChange={e => {
                        const updated = [...matchScoreForm.goal_events];
                        updated[idx] = { ...updated[idx], goals: Number(e.target.value) };
                        setMatchScoreForm({ ...matchScoreForm, goal_events: updated });
                      }}
                      className="w-16 bg-[#0b0507] border border-red-950 rounded-xl px-2 py-2 text-xs text-white text-center"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const updated = matchScoreForm.goal_events.filter((_, i) => i !== idx);
                        setMatchScoreForm({ ...matchScoreForm, goal_events: updated });
                      }}
                      className="text-xs text-red-500 px-2 py-1"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setScoringMatch(null)}
                  className="px-4 py-2 text-xs font-bold rounded-xl bg-zinc-800 text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-extrabold rounded-xl bg-red-600 hover:bg-red-500 text-white"
                >
                  Save Result
                </button>
              </div>
            </form>
          </div>
        );
      })()}  
    </div>
  );
}
