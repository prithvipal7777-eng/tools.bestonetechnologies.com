<?php

use Illuminate\Support\Facades\Schedule;

Schedule::command('app:prune-usage')->weekly();
