import { REST, Routes } from 'discord.js';
import 'dotenv/config';

export default {
  name: 'clientReady',
  once: true,
  async execute(client) {
    console.log(`✅ Бот ${client.user.tag} успешно запущен и подключен к Supabase!`);

    const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);
    const commandsData = [...client.commands.values()].map((c) => c.data.toJSON());

    try {
      await rest.put(
        Routes.applicationGuildCommands(process.env.CLIENT_ID, process.env.GUILD_ID),
        { body: commandsData }
      );
      console.log('✅ Слэш-команды зарегистрированы на сервере.');
    } catch (error) {
      console.error('❌ Ошибка регистрации команд:', error);
    }
  }
};
