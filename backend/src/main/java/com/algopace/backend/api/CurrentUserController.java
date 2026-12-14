package com.algopace.backend.api;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.algopace.backend.model.ApiModels.CurrentUser;
import com.algopace.backend.security.SupabasePrincipal;

@RestController
@RequestMapping("/api/v1/me")
public class CurrentUserController {
	@GetMapping
	public CurrentUser currentUser(@AuthenticationPrincipal SupabasePrincipal principal) {
		return new CurrentUser(principal.id(), principal.email());
	}
}
