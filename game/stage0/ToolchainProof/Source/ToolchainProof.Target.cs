using UnrealBuildTool;

public class ToolchainProofTarget : TargetRules
{
	public ToolchainProofTarget(TargetInfo Target) : base(Target)
	{
		Type = TargetType.Game;
		DefaultBuildSettings = BuildSettingsVersion.Latest;
		IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
		ExtraModuleNames.Add("ToolchainProof");
	}
}
