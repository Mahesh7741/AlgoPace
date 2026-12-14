package com.algopace.backend.api;

import java.util.UUID;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.algopace.backend.model.ApiModels.CloudProgress;
import com.algopace.backend.model.ApiModels.DailyGoalInput;
import com.algopace.backend.model.ApiModels.ProgressInput;
import com.algopace.backend.security.SupabasePrincipal;
import com.algopace.backend.service.ProgressService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/v1")
public class ProgressController {
	private final ProgressService progressService;

	public ProgressController(ProgressService progressService) {
		this.progressService = progressService;
	}

	@GetMapping("/progress")
	public CloudProgress progress(@AuthenticationPrincipal SupabasePrincipal principal) {
		return progressService.load(principal.accessToken(), principal.id());
	}

	@PutMapping("/progress/{questionId}")
	public void saveProgress(
			@AuthenticationPrincipal SupabasePrincipal principal,
			@PathVariable String questionId,
			@Valid @RequestBody ProgressInput input) {
		progressService.save(principal.accessToken(), principal.id(), questionId, input);
	}

	@PutMapping("/settings/daily-goal")
	public void saveDailyGoal(
			@AuthenticationPrincipal SupabasePrincipal principal,
			@Valid @RequestBody DailyGoalInput input) {
		progressService.saveDailyGoal(principal.accessToken(), principal.id(), input);
	}
}
