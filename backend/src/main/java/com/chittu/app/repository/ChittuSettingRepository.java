package com.chittu.app.repository;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.chittu.app.entity.ChittuSetting;

public interface ChittuSettingRepository extends JpaRepository<ChittuSetting, Long> {

    Optional<ChittuSetting> findFirstByActiveTrueOrderByIdAsc();
}
