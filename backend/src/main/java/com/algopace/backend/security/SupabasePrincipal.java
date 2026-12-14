package com.algopace.backend.security;

import java.util.UUID;

public record SupabasePrincipal(UUID id, String email, String accessToken) {
}
