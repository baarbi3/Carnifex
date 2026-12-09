import { ChatInputCommandInteraction, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { sendEmbed } from '../../utils/embedBuilder';

export const data = new SlashCommandBuilder()
  .setName("purge")
  .setDescription("purge past 14 days in the channeel")
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator);

export async function execute(interaction: ChatInputCommandInteraction) {
  await interaction.deferReply();

  if (!interaction.inGuild() || !interaction.channel) {
    return interaction.editReply({ content: 'This command only works in servers.'});
  }

  let totalDeleted = 0;
  
  while (true) {
    // Fetches up to 100 messages and filters out anything >= 14 days old
    const deleted = await interaction.channel.bulkDelete(100, true);
    totalDeleted += deleted.size;
  
    // Stop once no bulk-deletable messages (< 14 days) remain
    if (deleted.size === 0) break;
  }
  
  interaction.channel.send(`Deleted ${totalDeleted} messages.`)
}