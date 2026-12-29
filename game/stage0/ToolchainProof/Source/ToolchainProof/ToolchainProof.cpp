#include "CoreMinimal.h"
#include "DynamicRHI.h"
#include "HAL/PlatformMisc.h"
#include "HAL/PlatformTime.h"
#include "Misc/CommandLine.h"
#include "Misc/CoreDelegates.h"
#include "Misc/Parse.h"
#include "Modules/ModuleManager.h"
#include "RHIFeatureLevel.h"

#include <cstdio>

#if UE_BUILD_SHIPPING
#define PROOF_CONFIG "Shipping"
#elif UE_BUILD_TEST
#define PROOF_CONFIG "Test"
#else
#define PROOF_CONFIG "Development"
#endif

/**
 * With -ProveToolchain the game runs 300 frames, prints one line for prove.sh and quits.
 * It prints with printf because Shipping builds drop UE_LOG.
 */
class FToolchainProofModule : public FDefaultGameModuleImpl
{
public:
	virtual void StartupModule() override
	{
		if (FParse::Param(FCommandLine::Get(), TEXT("ProveToolchain")))
		{
			EndFrameHandle = FCoreDelegates::OnEndFrame.AddRaw(this, &FToolchainProofModule::OnEndFrame);
		}
	}

	virtual void ShutdownModule() override
	{
		FCoreDelegates::OnEndFrame.Remove(EndFrameHandle);
	}

private:
	void OnEndFrame()
	{
		if (Frames == 0)
		{
			FirstFrameTime = FPlatformTime::Seconds();
		}
		if (++Frames != 300)
		{
			return;
		}

		const char* Level = GMaxRHIFeatureLevel >= ERHIFeatureLevel::SM6 ? "SM6" : GMaxRHIFeatureLevel >= ERHIFeatureLevel::SM5 ? "SM5" : "below-SM5";
		std::printf("\nTOOLCHAIN_PROOF config=%s frames=%d seconds=%.1f rhi=%s level=%s\n", PROOF_CONFIG, Frames,
			FPlatformTime::Seconds() - FirstFrameTime, GDynamicRHI ? TCHAR_TO_UTF8(GDynamicRHI->GetName()) : "none", Level);
		std::fflush(stdout);
		FPlatformMisc::RequestExit(false);
	}

	FDelegateHandle EndFrameHandle;
	double FirstFrameTime = 0.0;
	int32 Frames = 0;
};

IMPLEMENT_PRIMARY_GAME_MODULE(FToolchainProofModule, ToolchainProof, "ToolchainProof");
