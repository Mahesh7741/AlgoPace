package com.algopace.backend.api;

import java.util.List;
import java.util.UUID;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.algopace.backend.model.ApiModels.CloudProgress;
import com.algopace.backend.model.ApiModels.DailyGoalInput;
import com.algopace.backend.model.ApiModels.ModuleInput;
import com.algopace.backend.model.ApiModels.Question;
import com.algopace.backend.model.ApiModels.QuestionInput;
import com.algopace.backend.model.ApiModels.Sheet;
import com.algopace.backend.model.ApiModels.SheetInput;
import com.algopace.backend.model.ApiModels.SheetModule;
import com.algopace.backend.model.ApiModels.SheetPermission;
import com.algopace.backend.model.ApiModels.SheetWorkspace;
import com.algopace.backend.model.ApiModels.GrantPermissionInput;
import com.algopace.backend.security.SupabasePrincipal;
import com.algopace.backend.service.ProgressService;
import com.algopace.backend.service.SheetService;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;

@Validated
@RestController
@RequestMapping("/api/v1")
public class SheetController {
	private final SheetService sheetService;
	private final ProgressService progressService;

	public SheetController(SheetService sheetService, ProgressService progressService) {
		this.sheetService = sheetService;
		this.progressService = progressService;
	}

	@GetMapping("/sheets")
	public List<Sheet> listSheets(@AuthenticationPrincipal SupabasePrincipal principal) {
		return sheetService.listSheets(principal.accessToken());
	}

	@GetMapping("/sheets/{sheetId}/workspace")
	public SheetWorkspace workspace(
			@AuthenticationPrincipal SupabasePrincipal principal,
			@PathVariable UUID sheetId) {
		String token = principal.accessToken();
		Sheet sheet = sheetService.findSheet(token, sheetId);
		CloudProgress progress = progressService.load(token, principal.id());
		return new SheetWorkspace(
				sheetService.listSheets(token),
				sheet,
				sheetService.listModules(token, sheetId, false),
				sheetService.listUserPermissions(token, principal.id()),
				sheetService.listQuestions(token, sheetId, false),
				progress.records(),
				progress.dailyGoal(),
				sheetService.isAdmin(token),
				sheetService.canEdit(token, sheetId),
				sheetService.canManage(token, sheetId));
	}

	@GetMapping("/sheets/{sheetId}/catalog")
	public Catalog catalog(
			@AuthenticationPrincipal SupabasePrincipal principal,
			@PathVariable UUID sheetId,
			@RequestParam(defaultValue = "false") boolean includeArchived) {
		String token = principal.accessToken();
		return new Catalog(
				sheetService.listModules(token, sheetId, includeArchived),
				sheetService.listQuestions(token, sheetId, includeArchived));
	}

	@PostMapping("/sheets")
	public Sheet createSheet(
			@AuthenticationPrincipal SupabasePrincipal principal,
			@Valid @RequestBody SheetInput input) {
		return sheetService.createSheet(principal.accessToken(), principal.id(), input);
	}

	@PatchMapping("/sheets/{sheetId}")
	public void updateSheet(
			@AuthenticationPrincipal SupabasePrincipal principal,
			@PathVariable UUID sheetId,
			@Valid @RequestBody SheetInput input) {
		sheetService.updateSheet(principal.accessToken(), sheetId, input);
	}

	@PostMapping("/sheets/{sheetId}/modules")
	public SheetModule createModule(
			@AuthenticationPrincipal SupabasePrincipal principal,
			@PathVariable UUID sheetId,
			@Valid @RequestBody ModuleInput input) {
		return sheetService.createModule(principal.accessToken(), sheetId, input);
	}

	@PatchMapping("/sheets/{sheetId}/modules/{moduleId}")
	public void updateModule(
			@AuthenticationPrincipal SupabasePrincipal principal,
			@PathVariable UUID sheetId,
			@PathVariable UUID moduleId,
			@Valid @RequestBody ModuleInput input) {
		sheetService.updateModule(principal.accessToken(), sheetId, moduleId, input);
	}

	@PatchMapping("/sheets/{sheetId}/modules/{moduleId}/archive")
	public void archiveModule(
			@AuthenticationPrincipal SupabasePrincipal principal,
			@PathVariable UUID sheetId,
			@PathVariable UUID moduleId,
			@Valid @RequestBody ArchiveInput input) {
		sheetService.archiveModule(principal.accessToken(), sheetId, moduleId, input.archived());
	}

	@PostMapping("/sheets/{sheetId}/questions")
	public void createQuestion(
			@AuthenticationPrincipal SupabasePrincipal principal,
			@PathVariable UUID sheetId,
			@RequestParam @Min(0) int topicOrder,
			@Valid @RequestBody QuestionInput input) {
		sheetService.createQuestion(principal.accessToken(), sheetId, topicOrder, input);
	}

	@PatchMapping("/sheets/{sheetId}/questions/{questionId}")
	public void updateQuestion(
			@AuthenticationPrincipal SupabasePrincipal principal,
			@PathVariable UUID sheetId,
			@PathVariable String questionId,
			@RequestParam @Min(0) int topicOrder,
			@Valid @RequestBody QuestionInput input) {
		sheetService.updateQuestion(principal.accessToken(), sheetId, questionId, topicOrder, input);
	}

	@PatchMapping("/sheets/{sheetId}/questions/{questionId}/archive")
	public void archiveQuestion(
			@AuthenticationPrincipal SupabasePrincipal principal,
			@PathVariable UUID sheetId,
			@PathVariable String questionId,
			@Valid @RequestBody ArchiveInput input) {
		sheetService.archiveQuestion(principal.accessToken(), sheetId, questionId, input.archived());
	}

	@GetMapping("/sheets/{sheetId}/permissions")
	public List<SheetPermission> permissions(
			@AuthenticationPrincipal SupabasePrincipal principal,
			@PathVariable UUID sheetId) {
		return sheetService.listSheetPermissions(principal.accessToken(), sheetId);
	}

	@PostMapping("/sheets/{sheetId}/permissions")
	public List<SheetPermission> grantPermission(
			@AuthenticationPrincipal SupabasePrincipal principal,
			@PathVariable UUID sheetId,
			@Valid @RequestBody GrantPermissionInput input) {
		return sheetService.grantPermission(
				principal.accessToken(),
				sheetId,
				input.email(),
				input.permission());
	}

	@DeleteMapping("/sheets/{sheetId}/permissions/{userId}")
	public void revokePermission(
			@AuthenticationPrincipal SupabasePrincipal principal,
			@PathVariable UUID sheetId,
			@PathVariable UUID userId) {
		sheetService.revokePermission(principal.accessToken(), sheetId, userId);
	}

	public record Catalog(List<SheetModule> modules, List<Question> questions) {
	}

	public record ArchiveInput(boolean archived) {
	}
}
