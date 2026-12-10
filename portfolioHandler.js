import {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  PermissionFlagsBits,
  MessageFlags
} from 'discord.js';
import { supabase } from '../config/supabase.js';
import { getGuildConfig } from '../utils/configManager.js';
import { sendLog } from '../utils/logger.js';
import { hasPermission } from './rolesManager.js';

export async function handlePortfolioInteraction(interaction) {
  const { customId, guild, user, member } = interaction;

  // 1. Создание личного портфеля
  if (interaction.isButton() && customId.startsWith('port_create:')) {
    const tierType = customId.split(':')[1]; // 'test', 'main', 'tier'
    const config = await getGuildConfig(guild.id);

    const catMap = {
      test: config?.categories?.port_test,
      main: config?.categories?.port_main,
      tier: config?.categories?.port_tier
    };
    const tierNames = {
      test: 'Test',
      main: 'Begov / Main',
      tier: 'Tier 1–3'
    };

    const parentCategoryId = catMap[tierType];
    if (!parentCategoryId) {
      return interaction.reply({
        content: `❌ Категория для портфелей **${tierNames[tierType]}** ещё не привязана в админ-панели!`,
        flags: MessageFlags.Ephemeral
      });
    }

    // Проверяем, не создан ли уже портфель у этого игрока
    const { data: uRow } = await supabase.from('users').select('*').eq('discord_id', user.id).single();
    if (uRow?.portfolio_channel_id) {
      const existingCh = await guild.channels.fetch(uRow.portfolio_channel_id).catch(() => null);
      if (existingCh) {
        return interaction.reply({
          content: `⚠️ У вас уже есть личный портфель: ${existingCh}`,
          flags: MessageFlags.Ephemeral
        });
      }
    }

    const viewerRoles = Array.isArray(config?.roles?.perm_view_portfolios) ? config.roles.perm_view_portfolios : [];

    const overwrites = [
      { id: guild.id, deny: [PermissionFlagsBits.ViewChannel] },
      {
        id: user.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory,
          PermissionFlagsBits.AttachFiles,
          PermissionFlagsBits.EmbedLinks
        ]
      }
    ];

    for (const rId of viewerRoles) {
      overwrites.push({
        id: rId,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory,
          PermissionFlagsBits.ManageMessages
        ]
      });
    }

    const rawName = uRow?.nickname || member.displayName || user.username;
    const cleanName = rawName.toLowerCase().replace(/[^a-z0-9а-яё_-]/gi, '-').replace(/-+/g, '-').slice(0, 20) || user.id;

    try {
      const portChannel = await guild.channels.create({
        name: `портфель-${cleanName}`,
        type: ChannelType.GuildText,
        parent: parentCategoryId,
        permissionOverwrites: overwrites,
        topic: `Личный портфель участника ${user.tag} (${user.id}) | Категория: ${tierNames[tierType]}`
      });

      await supabase.from('users').upsert([{
        discord_id: user.id,
        guild_id: guild.id,
        portfolio_channel_id: portChannel.id
      }]);

      const welcomeEmbed = new EmbedBuilder()
        .setTitle(`📁 Личный портфель: ${member.displayName}`)
        .setDescription(
          `Добро пожаловать в ваш личный портфель категории **${tierNames[tierType]}**!\n\n` +
          `• Сюда вы можете загружать откаты, скриншоты статистики, достижения и отчёты.\n` +
          `• Доступ к каналу есть только у вас и старшего состава семьи.`
        )
        .setColor('#5865F2')
        .setThumbnail(user.displayAvatarURL())
        .setTimestamp();

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`port_delete:${user.id}`)
          .setLabel('Удалить портфель (Стафф)')
          .setEmoji('🗑️')
          .setStyle(ButtonStyle.Danger)
      );

      await portChannel.send({ content: `${user}`, embeds: [welcomeEmbed], components: [row] });

      await sendLog(guild, 'staff_actions', {
        title: '📁 Создан личный портфель',
        color: '#57F287',
        user,
        fields: [
          { name: 'Владелец', value: `${user}`, inline: true },
          { name: 'Категория', value: tierNames[tierType], inline: true },
          { name: 'Канал', value: `${portChannel}`, inline: true }
        ]
      });

      return interaction.reply({
        content: `✅ Ваш личный портфель создан: ${portChannel}`,
        flags: MessageFlags.Ephemeral
      });
    } catch (err) {
      console.error('[Portfolio Create Error]:', err);
      return interaction.reply({
        content: '❌ Не удалось создать канал портфеля. Проверь права бота «Управлять каналами».',
        flags: MessageFlags.Ephemeral
      });
    }
  }

  // 2. Удаление портфеля проверяющим составом
  if (interaction.isButton() && customId.startsWith('port_delete:')) {
    const ownerId = customId.split(':')[1];
    const canManage = await hasPermission(member, 'perm_view_portfolios');
    if (!canManage) {
      return interaction.reply({ content: '⛔ Удалять портфели может только старший состав.', flags: MessageFlags.Ephemeral });
    }

    await supabase.from('users').update({ portfolio_channel_id: null }).eq('discord_id', ownerId);
    await sendLog(guild, 'staff_actions', {
      title: '🗑️ Удалён личный портфель',
      color: '#ED4245',
      user,
      fields: [
        { name: 'Канал', value: `\`${interaction.channel.name}\``, inline: true },
        { name: 'Удалил', value: `${user}`, inline: true }
      ]
    });

    await interaction.reply({ content: '🗑️ Портфель отвязан и будет удалён через 5 секунд...' });
    setTimeout(() => interaction.channel.delete().catch(() => null), 5000);
  }
}

