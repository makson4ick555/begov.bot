import {
  SlashCommandBuilder,
  PermissionFlagsBits,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle
} from 'discord.js';
import { getGuildConfig } from '../utils/configManager.js';

export default {
  data: new SlashCommandBuilder()
    .setName('admin')
    .setDescription('Опубликовать и закрепить главную панель управления семьёй')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction) {
    const config = await getGuildConfig(interaction.guild.id);
    const captOpen = config?.roles?.status_capt_open !== 'closed';
    const rpOpen = config?.roles?.status_rp_open !== 'closed';

    const embed = new EmbedBuilder()
      .setTitle('⚔️ Главная панель управления семьёй')
      .setDescription(
        'Полное управление составом, ролями, каналами, набором, статистикой и конструктором всех панелей.\n\n' +
        `• 📋 **Набор в семью:** Capt (${captOpen ? '🟢' : '🔴'}) | RP (${rpOpen ? '🟢' : '🔴'})\n` +
        '• 🎨 **Конструктор панелей** — тексты, фото, навигация и поля анкет.\n' +
        '• 🎭 **Роли, ранги и доступы** — создание ролей, ветки отделов и права.\n' +
        '• 🔌 **Служебные каналы** — привязка каналов логов и категорий.\n' +
        '• 📟 **Мастер панелей** — привязка к каналам и массовое обновление.'
      )
      .setColor('#5865F2')
      .setThumbnail(interaction.guild.iconURL())
      .setFooter({ text: 'Begov Family Control System • Панель закреплена' });

    const row1 = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('adm_recruit_control').setLabel('Управление набором').setEmoji('📋').setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId('adm_player_manage').setLabel('Управление игроком').setEmoji('👤').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('adm_activity').setLabel('Актив и дайджест').setEmoji('📊').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('adm_portfolios').setLabel('Портфели').setEmoji('📁').setStyle(ButtonStyle.Secondary)
    );

    const row2 = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('adm_blacklist').setLabel('Чёрный список').setEmoji('⛔').setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId('adm_warn_panel').setLabel('Выговор').setEmoji('⚠️').setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId('adm_vod_req').setLabel('Запрос откатов').setEmoji('🎥').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('adm_moderation').setLabel('Модерация').setEmoji('🛡️').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('adm_audit').setLabel('Аудит ролей и ников').setEmoji('🔍').setStyle(ButtonStyle.Secondary)
    );

    const row3 = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('adm_points_add').setLabel('Добавить баллы').setEmoji('➕').setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId('adm_points_sub').setLabel('Снять баллы').setEmoji('➖').setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId('adm_vacations').setLabel('Отпуск участников').setEmoji('🏖️').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('adm_afk_stats').setLabel('Статистика АФК').setEmoji('💤').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('adm_shop_tasks').setLabel('Магазин и баллы').setEmoji('🛒').setStyle(ButtonStyle.Secondary)
    );

    const row4 = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('adm_recruit_active').setLabel('Актив рекрутов').setEmoji('📈').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('adm_staff_list').setLabel('Состав стаффа').setEmoji('👑').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('adm_maps').setLabel('Карты каптов').setEmoji('🗺️').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('adm_backup').setLabel('Скачать бэкап').setEmoji('💾').setStyle(ButtonStyle.Secondary)
    );

    const row5 = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('adm_constructor').setLabel('Конструктор панелей').setEmoji('🎨').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('adm_roles').setLabel('Роли, ранги и доступы').setEmoji('🎭').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('adm_channels').setLabel('Служебные каналы').setEmoji('🔌').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('adm_create_entity').setLabel('Создать роль/канал').setEmoji('➕').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('adm_master').setLabel('Мастер панелей').setEmoji('📟').setStyle(ButtonStyle.Success)
    );

    await interaction.deferReply({ ephemeral: true });
    await interaction.deleteReply().catch(() => null);

    const msg = await interaction.channel.send({
      embeds: [embed],
      components: [row1, row2, row3, row4, row5]
    });
    await msg.pin().catch(() => null);
  }
};
