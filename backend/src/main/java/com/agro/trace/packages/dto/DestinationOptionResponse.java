package com.agro.trace.packages.dto;

/** A manufacturer plant a lot/package can be headed to, with its route from a centre. */
public record DestinationOptionResponse(
        String manufacturerUuid,
        String name,
        String email,
        String city,
        Double distanceKm,
        /** DIRECT (single chain, within 200 km) or RELAY (via nodal hops). */
        String mode,
        String routeSummary
) {}
