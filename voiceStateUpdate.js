import { supabase } from '../config/supabase.js';

const voiceSessions = new Map();

export default {
  name: 'voiceStateUpdate',
  async execute(oldState, newState) {
    const member = newState.member || oldState.member;
    if (!member || member.user.bot) return;

    const userId = member.id;
    const guildId = member.guild.id;
    const key = `${guildId}:${userId}`;

    // Зашёл в войс (и не в AFK-канале сервера)
    if (!oldState.channelId && newState.channelId) {
      if (newState.channelId !== member.guild.afkChannelId) {
        voiceSessions.set(key, Date.now());
      }
      return;
    }

    // Вышел из войса или перешёл в AFK-канал
    if (oldState.channelId && (!newState.channelId || newState.channelId === member.guild.afkChannelId)) {
      const joinedAt = voiceSessions.get(key);
      if (!joinedAt) return;
      voiceSessions.delete(key);

      const secondsSpent = Math.floor((Date.now() - joinedAt) / 1000);
      if (secondsSpent < 5) return;

      let { data: uRow } = await supabase.from('users').select('voice_seconds').eq('discord_id', userId).single();
      if (!uRow) {
        await supabase.from('users').insert([{ discord_id: userId, guild_id: guildId, voice_seconds: secondsSpent }]);
      } else {
        await supabase
          .from('users')
          .update({ voice_seconds: Number(uRow.voice_seconds || 0) + secondsSpent })
          .eq('discord_id', userId);
      }
    }
  }
};
