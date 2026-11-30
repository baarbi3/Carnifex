import { ChatInputCommandInteraction, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { sendEmbed } from '../../utils/embedBuilder';

export const data = new SlashCommandBuilder()
  .setName("kick")
  .setDescription("Kick the tagged user")
  .addUserOption(option => 
    option.setName("target")
    .setDescription("The user you want to kick")
    .setRequired(true)
  ).addStringOption(option => 
    option.setName("reason")
    .setDescription("Write a short reason for the kick")
    .setRequired(true)
  ).setDefaultMemberPermissions(PermissionFlagsBits.KickMembers);

export async function execute(interaction: ChatInputCommandInteraction) {
  await interaction.deferReply();
  if (!interaction.guild) {
    const error = sendEmbed({ title: "Error", description: "This command is only available to guilds" })
    return interaction.editReply({embeds: [error]})
  }

  const target = interaction.options.getUser('target');
  const reason = interaction.options.getString('reason');
  
  try {
    if (!target ) return;
    if (target.username == "baarbi3") {
      return interaction.editReply("COMMAND FAILED: You can't kick the Giga");
    }

    if (!target || !reason){ 
      return interaction.editReply("COMMAND FAILED: REASON OR TARGET NOT PROVIDED"); // Only adding this due to typescript crying, I don't think Discord will let such happen
    }

    await target.send(`You were kicked from ${interaction.guild.name} for the reason: ${reason}`);
    await interaction.guild?.members.kick(target);

    const message = sendEmbed({ title: "Kicked User", description: `The user ${target} has been kicked for the reason: ${reason}`});
    await interaction.editReply({ embeds: [message] })
  } catch (error) {
      console.error(error);
      await interaction.editReply({ 
          content: 'Failed to kick the user. Check my permissions or role hierarchy.', 
      });
  }
}