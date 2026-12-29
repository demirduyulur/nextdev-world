using UnrealBuildTool;

public class ToolchainProofEditorTarget : TargetRules
{
	public ToolchainProofEditorTarget(TargetInfo Target) : base(Target)
	{
		Type = TargetType.Editor;
		DefaultBuildSettings = BuildSettingsVersion.Latest;
		IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
		ExtraModuleNames.Add("ToolchainProof");
	}
}
