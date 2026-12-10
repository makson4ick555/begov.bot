import { EmbedBuilder } from 'discord.js';
import { getGuildConfig } from './configManager.js';

export async function sendLog(guild, logKey, options = {}) {
  try {
    const config = await getGuildConfig(guild.id);
    const channelId = config?.channels?.[logKey];
    if (!channelId) return;

    const channel = await guild.channels.fetch(channelId).catch(() => null);
    if (!channel || !channel.isTextBased()) return;

    const embed = new EmbedBuilder()
      .setTitle(options.title || 'Системный лог')
      .setDescription(options.description || null)
      .setColor(options.color || '#2B2D31')
      .setTimestamp();

    if (options.fields?.length) {
      embed.addFields(options.fields);
    }
    if (options.user) {
      embed.setAuthor({
        name: `${options.user.tag} (${options.user.id})`,
        iconURL: options.user.displayAvatarURL()
      });
    }
    if (options.thumbnail) {
      embed.setThumbnail(options.thumbnail);
    }

    await channel.send({ embeds: [embed] });
  } catch (err) {
    console.error(`[Logger Error - ${logKey}]:`, err.message);
  }
}
