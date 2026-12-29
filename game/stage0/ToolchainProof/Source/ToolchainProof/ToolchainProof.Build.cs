using UnrealBuildTool;

public class ToolchainProof : ModuleRules
{
	public ToolchainProof(ReadOnlyTargetRules Target) : base(Target)
	{
		PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
		PrivateDependencyModuleNames.AddRange(new string[] { "Core", "CoreUObject", "Engine", "RHI" });
	}
}
